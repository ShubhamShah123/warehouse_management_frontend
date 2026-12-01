# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: warehouse-e2e.spec.ts >> Testing race condition between 2 technicians of loading in same storage space
- Location: tests\warehouse-e2e.spec.ts:150:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 1

  Array [
    200,
-   409,
+   500,
  ]
```

# Test source

```ts
  165 | 		await pageA.getByRole("button", { name: "Login" }).click();
  166 | 
  167 | 		await expect(pageA).toHaveURL(/\/technician$/);
  168 | 
  169 | 		const sessionA = await pageA.evaluate(() => {
  170 | 			return localStorage.getItem("auth") ?? sessionStorage.getItem("auth");
  171 | 		});
  172 | 
  173 | 		expect(sessionA).not.toBeNull();
  174 | 		tokenA = JSON.parse(sessionA!).access;
  175 | 
  176 | 		// Authenticate technician B independently
  177 | 		await pageB.goto("/");
  178 | 		await pageB.getByLabel("Username").fill(technicianUsername);
  179 | 		await pageB.getByLabel("Password").fill(technicianPassword);
  180 | 		await pageB.getByRole("button", { name: "Login" }).click();
  181 | 
  182 | 		await expect(pageB).toHaveURL(/\/technician$/);
  183 | 
  184 | 		const sessionB = await pageB.evaluate(() => {
  185 | 			return localStorage.getItem("auth") ?? sessionStorage.getItem("auth");
  186 | 		});
  187 | 
  188 | 		expect(sessionB).not.toBeNull();
  189 | 		tokenB = JSON.parse(sessionB!).access;
  190 | 
  191 | 		// Verify that both pallets are available before the test
  192 | 		const availablePalletsResponse = await pageA.request.get(
  193 | 			`${API_BASE_URL}/warehouse/available-pallets`,
  194 | 			{
  195 | 				headers: {
  196 | 					Authorization: `Bearer ${tokenA}`,
  197 | 				},
  198 | 			}
  199 | 		);
  200 | 
  201 | 		expect(availablePalletsResponse.status()).toBe(200);
  202 | 
  203 | 		const availableData = await availablePalletsResponse.json();
  204 | 
  205 | 		expect(availableData.pallets.some(
  206 | 			(p: { id: number }) => p.id === 2
  207 | 		)).toBeTruthy();
  208 | 
  209 | 		expect(availableData.pallets.some(
  210 | 			(p: { id: number }) => p.id === 3
  211 | 		)).toBeTruthy();
  212 | 
  213 | 		// Both requests target B1 using different pallets
  214 | 		const payloadA = {
  215 | 			pallet_id: 2,
  216 | 			pallet_number: "PL_002",
  217 | 			product_id: 1,
  218 | 			product_name: "Laptop",
  219 | 			barcode: "BC100001",
  220 | 			quantity: 10,
  221 | 			destination_id: 2,
  222 | 			destination_code: "B1",
  223 | 		};
  224 | 
  225 | 		const payloadB = {
  226 | 			pallet_id: 3,
  227 | 			pallet_number: "PL_003",
  228 | 			product_id: 1,
  229 | 			product_name: "Laptop",
  230 | 			barcode: "BC100001",
  231 | 			quantity: 10,
  232 | 			destination_id: 2,
  233 | 			destination_code: "B1",
  234 | 		};
  235 | 
  236 | 		// Submit both requests concurrently
  237 | 		const [responseA, responseB] = await Promise.all([
  238 | 			pageA.request.post(
  239 | 				`${API_BASE_URL}/warehouse/load-pallet`,
  240 | 				{
  241 | 					headers: {
  242 | 						Authorization: `Bearer ${tokenA}`,
  243 | 					},
  244 | 					data: payloadA,
  245 | 				}
  246 | 			),
  247 | 
  248 | 			pageB.request.post(
  249 | 				`${API_BASE_URL}/warehouse/load-pallet`,
  250 | 				{
  251 | 					headers: {
  252 | 						Authorization: `Bearer ${tokenB}`,
  253 | 					},
  254 | 					data: payloadB,
  255 | 				}
  256 | 			),
  257 | 		]);
  258 | 
  259 | 		console.log("Technician A:", responseA.status(), await responseA.text());
  260 | 		console.log("Technician B:", responseB.status(), await responseB.text());
  261 | 
  262 | 		// Exactly one request should succeed
  263 | 		const statuses = [ responseA.status(), responseB.status(),].sort();
  264 | 
> 265 | 		expect(statuses).toEqual([200, 409]);
      |                    ^ Error: expect(received).toEqual(expected) // deep equality
  266 | 
  267 | 		// Verify the rejected request was caused by destination contention,
  268 | 		// not shuttle unavailability.
  269 | 		const rejectedResponse = responseA.status() === 409 ? responseA : responseB;
  270 | 
  271 | 		const rejectedData = await rejectedResponse.json();
  272 | 
  273 | 		expect([ "Destination already occupied.", "Pallet or Destination was changed. Please Refresh.",]).toContain(rejectedData.error);
  274 | 
  275 | 		// Verify final occupancy through the technician dashboard API
  276 | 		const locationsResponse = await pageA.request.get(
  277 | 			`${API_BASE_URL}/warehouse/dashboard/locations`,
  278 | 			{
  279 | 				headers: {
  280 | 					Authorization: `Bearer ${tokenA}`,
  281 | 				},
  282 | 			}
  283 | 		);
  284 | 
  285 | 		expect(locationsResponse.status()).toBe(200);
  286 | 
  287 | 		const locationsData = await locationsResponse.json();
  288 | 
  289 | 		const locationB1 = locationsData.locations.find(
  290 | 			(location: { code: string }) => location.code === "B1"
  291 | 		);
  292 | 
  293 | 		expect(locationB1).toBeDefined();
  294 | 		expect(locationB1.is_occupied).toBe(true);
  295 | 		expect(locationB1.pallet).not.toBeNull();
  296 | 
  297 | 		expect(["PL_002", "PL_003",]).toContain(locationB1.pallet.pallet_number);
  298 | 
  299 | 		console.log("Winning pallet: ",locationB1.pallet.pallet_number);
  300 | 
  301 | 	} finally {
  302 | 		// Restore B1 to its original free state
  303 | 		if (tokenA) {
  304 | 			const locationsResponse = await pageA.request.get(
  305 | 				`${API_BASE_URL}/warehouse/dashboard/locations`,
  306 | 				{
  307 | 					headers: {
  308 | 						Authorization: `Bearer ${tokenA}`,
  309 | 					},
  310 | 				}
  311 | 			);
  312 | 
  313 | 			if (locationsResponse.ok()) {
  314 | 				const locationsData = await locationsResponse.json();
  315 | 
  316 | 				const locationB1 = locationsData.locations.find(
  317 | 					(location: { code: string }) => location.code === "B1"
  318 | 				);
  319 | 
  320 | 				if (locationB1?.pallet) {
  321 | 					await pageA.request.post(
  322 | 						`${API_BASE_URL}/warehouse/unload-pallet`,
  323 | 						{
  324 | 							headers: {
  325 | 								Authorization: `Bearer ${tokenA}`,
  326 | 							},
  327 | 							data: {
  328 | 								id: 2,
  329 | 								code: "B1",
  330 | 							},
  331 | 						}
  332 | 					);
  333 | 				}
  334 | 			}
  335 | 		}
  336 | 
  337 | 		await contextA.close();
  338 | 		await contextB.close();
  339 | 	}
  340 | });
  341 | 
```