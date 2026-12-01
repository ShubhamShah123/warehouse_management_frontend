import { test, expect } from "@playwright/test";
import { testCredentials } from "./test-credentials";

const API_BASE_URL =  process.env.API_BASE_URL || "http://127.0.0.1:8000";

const adminUsername = testCredentials.admin.username;
const adminPassword = testCredentials.admin.password;

const auditorUsername = testCredentials.auditor.username;
const auditorPassword = testCredentials.auditor.password;

const technicianUsername = testCredentials.technician.username;
const technicianPassword = testCredentials.technician.password;


// Test 1: Admin can login with valid credentials
test(("Admin can login with valid credentials"), async ({ page }) => {
	expect(adminUsername, "Set EVAL_ADMIN_USERNAME").toBeTruthy();
	expect(adminPassword, "Set EVAL_ADMIN_PASSWORD").toBeTruthy();

	await page.goto("/")

	await page.getByLabel("Username").fill(adminUsername)
	await page.getByLabel("Password").fill(adminPassword)

	await page.getByRole("button", {name: "Login"}).click()
	await expect(page).toHaveURL(/\/admin$/);
});

// Test 2: Login reject for incoorect username or password
test(("Login reject for incoorect username or password"), async ({ page }) => {
	expect(adminUsername, "Set EVAL_ADMIN_USERNAME").toBeTruthy();
	expect(adminPassword, "Set EVAL_ADMIN_PASSWORD").toBeTruthy();

	await page.goto("/")

	await page.getByLabel("Username").fill(adminUsername)
	await page.getByLabel("Password").fill("DefinitelyWrongPassword123")

	await page.getByRole("button", {name: "Login"}).click()
	await expect(page).toHaveURL(/\/$/);

	await expect(page.locator('[class*="login-error"]')).toBeVisible();
});

// Test 3: Auditor can access auditor dashboard
test("Auditor can access auditor dashboard", async ({ page }) => {
	await page.goto("/");

	await page.getByLabel("Username").fill(auditorUsername);
	await page.getByLabel("Password").fill(auditorPassword);

	await page.getByRole("button", { name: "Login" }).click();

	await expect(page).toHaveURL(/\/auditor$/);
});

// Test 4: Auditor cannot access admin or technician dashboards
test("Auditor cannot access admin or technician dashboards", async ({ page }) => {
	await page.goto("/");

	await page.getByLabel("Username").fill(auditorUsername);
	await page.getByLabel("Password").fill(auditorPassword);

	await page.getByRole("button", { name: "Login" }).click();

	await expect(page).toHaveURL(/\/auditor$/);

	// Attempt to access admin dashboard
	await page.goto("/admin");
	await expect(page).toHaveURL(/\/auditor$/);

	// Attempt to access technician dashboard
	await page.goto("/technician");
	await expect(page).toHaveURL(/\/auditor$/);
});

// TESTS : LOAD - UNLOAD OPERATION BY TECHNICIAN
test.describe("Technician pallet operations", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/");

		await page.getByLabel("Username").fill(technicianUsername);
		await page.getByLabel("Password").fill(technicianPassword);
		await page.getByRole("button", { name: "Login" }).click();

		await expect(page).toHaveURL(/\/technician$/);
		await expect(page.getByRole("group", {
			name: "Warehouse floor",
		})).toBeVisible();
	});

	
	// TEST 5: TECHNICIAN CAN LOAD A FREE PALLET
	test("Technician can load a free pallet", async ({ page }) => {
		await page.getByRole("button", { name: "LOAD" }).click();

		await expect(page.getByRole("dialog")).toBeVisible();

		await page.locator("#load-pallet").selectOption("2");
		await page.locator("#load-product").selectOption("1");
		await page.locator("#load-quantity").fill("10");
		await page.locator("#load-location").selectOption("2");

		const loadResponse = page.waitForResponse(response =>
			response.url().includes("/load-pallet") && response.request().method() === "POST"
		);

		await page.getByRole("button", { name: "Load", exact: true }).click();

		const response = await loadResponse;

		expect(response.status()).toBe(200);

		await expect(page.getByText("Pallet PL_002 loaded at B1")).toBeVisible({ timeout: 25000 });
		await expect(page.getByRole("button", { name: "B1: Occupied" })).toBeVisible({ timeout: 15000 });
	});


	// TEST 6: TECHNICIAN UNLOADING A STORAGE LOCATION
	test("Technician unloading a storage location", async ({ page }) => {
		await page.getByRole("button", { name: "B1: Occupied" }).click();

		await expect(page.getByRole("heading", { name: "Location B1" })).toBeVisible();

		const unloadResponsePromise = page.waitForResponse(response =>
			response.url().includes("/unload-pallet") &&
			response.request().method() === "POST"
		);

		await page.getByRole("button", { name: "Unload", exact: true }).click();

		const response = await unloadResponsePromise;

		expect(response.status()).toBe(200);

		await expect(page.getByText("Storage Location B1 is FREE")).toBeVisible({ timeout: 15000 });

		await expect(page.getByRole("button", { name: "B1: Free" })).toBeVisible({ timeout: 15000 });

		// Close the modal using Escape
		await page.keyboard.press("Escape");

		await expect(page.getByRole("heading", { name: "Location B1" })).not.toBeVisible();
	});
});


// TEST 7: TECHNICIAN RACE CONDITION TESTING
test("Testing race condition between 2 technicians of loading in same storage space", async ({ browser }) => {
	const contextA = await browser.newContext();
	const contextB = await browser.newContext();

	const pageA = await contextA.newPage();
	const pageB = await contextB.newPage();

	let tokenA = "";
	let tokenB = "";

	try {
		// Authenticate technician A
		await pageA.goto("/");
		await pageA.getByLabel("Username").fill(technicianUsername);
		await pageA.getByLabel("Password").fill(technicianPassword);
		await pageA.getByRole("button", { name: "Login" }).click();

		await expect(pageA).toHaveURL(/\/technician$/);

		const sessionA = await pageA.evaluate(() => {
			return localStorage.getItem("auth") ?? sessionStorage.getItem("auth");
		});

		expect(sessionA).not.toBeNull();
		tokenA = JSON.parse(sessionA!).access;

		// Authenticate technician B independently
		await pageB.goto("/");
		await pageB.getByLabel("Username").fill(technicianUsername);
		await pageB.getByLabel("Password").fill(technicianPassword);
		await pageB.getByRole("button", { name: "Login" }).click();

		await expect(pageB).toHaveURL(/\/technician$/);

		const sessionB = await pageB.evaluate(() => {
			return localStorage.getItem("auth") ?? sessionStorage.getItem("auth");
		});

		expect(sessionB).not.toBeNull();
		tokenB = JSON.parse(sessionB!).access;

		// Verify that both pallets are available before the test
		const availablePalletsResponse = await pageA.request.get(
			`${API_BASE_URL}/warehouse/available-pallets`,
			{
				headers: {
					Authorization: `Bearer ${tokenA}`,
				},
			}
		);

		expect(availablePalletsResponse.status()).toBe(200);

		const availableData = await availablePalletsResponse.json();

		expect(availableData.pallets.some(
			(p: { id: number }) => p.id === 2
		)).toBeTruthy();

		expect(availableData.pallets.some(
			(p: { id: number }) => p.id === 3
		)).toBeTruthy();

		// Both requests target B1 using different pallets
		const payloadA = {
			pallet_id: 2,
			pallet_number: "PL_002",
			product_id: 1,
			product_name: "Laptop",
			barcode: "BC100001",
			quantity: 10,
			destination_id: 2,
			destination_code: "B1",
		};

		const payloadB = {
			pallet_id: 3,
			pallet_number: "PL_003",
			product_id: 1,
			product_name: "Laptop",
			barcode: "BC100001",
			quantity: 10,
			destination_id: 2,
			destination_code: "B1",
		};

		// Submit both requests concurrently
		const [responseA, responseB] = await Promise.all([
			pageA.request.post(
				`${API_BASE_URL}/warehouse/load-pallet`,
				{
					headers: {
						Authorization: `Bearer ${tokenA}`,
					},
					data: payloadA,
				}
			),

			pageB.request.post(
				`${API_BASE_URL}/warehouse/load-pallet`,
				{
					headers: {
						Authorization: `Bearer ${tokenB}`,
					},
					data: payloadB,
				}
			),
		]);

		console.log("Technician A:", responseA.status(), await responseA.text());
		console.log("Technician B:", responseB.status(), await responseB.text());

		// Exactly one request should succeed
		const statuses = [ responseA.status(), responseB.status(),].sort();

		expect(statuses).toEqual([200, 409]);

		// Verify the rejected request was caused by destination contention,
		// not shuttle unavailability.
		const rejectedResponse = responseA.status() === 409 ? responseA : responseB;

		const rejectedData = await rejectedResponse.json();

		expect([ "Destination already occupied.", "Pallet or Destination was changed. Please Refresh.",]).toContain(rejectedData.error);

		// Verify final occupancy through the technician dashboard API
		const locationsResponse = await pageA.request.get(
			`${API_BASE_URL}/warehouse/dashboard/locations`,
			{
				headers: {
					Authorization: `Bearer ${tokenA}`,
				},
			}
		);

		expect(locationsResponse.status()).toBe(200);

		const locationsData = await locationsResponse.json();

		const locationB1 = locationsData.locations.find(
			(location: { code: string }) => location.code === "B1"
		);

		expect(locationB1).toBeDefined();
		expect(locationB1.is_occupied).toBe(true);
		expect(locationB1.pallet).not.toBeNull();

		expect(["PL_002", "PL_003",]).toContain(locationB1.pallet.pallet_number);

		console.log("Winning pallet: ",locationB1.pallet.pallet_number);

	} finally {
		// Restore B1 to its original free state
		if (tokenA) {
			const locationsResponse = await pageA.request.get(
				`${API_BASE_URL}/warehouse/dashboard/locations`,
				{
					headers: {
						Authorization: `Bearer ${tokenA}`,
					},
				}
			);

			if (locationsResponse.ok()) {
				const locationsData = await locationsResponse.json();

				const locationB1 = locationsData.locations.find(
					(location: { code: string }) => location.code === "B1"
				);

				if (locationB1?.pallet) {
					await pageA.request.post(
						`${API_BASE_URL}/warehouse/unload-pallet`,
						{
							headers: {
								Authorization: `Bearer ${tokenA}`,
							},
							data: {
								id: 2,
								code: "B1",
							},
						}
					);
				}
			}
		}

		await contextA.close();
		await contextB.close();
	}
});
