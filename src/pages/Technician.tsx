import { Fragment, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearSession, getSession } from "../services/auth";
import {
	DASHBOARD_SUMMARY_URL,
	DASHBOARD_LOCATIONS_URL,
	DASHBOARD_SHUTTLES_URL,
	DASHBAORD_PALLETS_LIST_URL,
	AVAILABLE_PALLETS_URL,
    AVAILABLE_PRODUCTS_URL,
    AVAILABLE_LOCATIONS_URL,
	UNLOAD_PALLET_URL,
	LOAD_PALLET_URL,
	PROFILE_URL,
	PASSWORD_CHANGE_ACKNOWLEDGE_URL
} from "../services/api";
import styles from "./Technician.module.css";

const columns = ["A", "B", "C", "D", "E"];
const rows = [1, 2, 3, 4, 5];
const TRANSFER_POINT = "A1";

interface DashboardSummary {
	date: string;
	total_storage_locations: number;
	occupied_locations: number;
	free_locations: number;
	occupied_percentage: number;
}

interface Pallet {
	id: number;
	pallet_number: string;
	product_name: string;
	barcode: string;
	quantity: number;
	capacity: number;
	is_occupied: boolean;
	location: {
		id: number;
		code: string;
		row: number;
		column: number;
	} | null;
}

interface WarehouseLocation {
	id: number;
	code: string;
	row: number;
	column: number;
	location_type: "TRANSFER" | "STORAGE";
	is_occupied: boolean;
	pallet: Pallet | null;
}

interface Shuttle {
	id: number;
	shuttle_number: string;
	status: string;
	battery_percentage: number;
	updated_at: string;
}

interface PalletListItem {
	id: number;
	pallet_number: string;
}

interface AvailablePallet {
    id: number;
    pallet_number: string;
    capacity: number;
}

interface ProductOption {
    id: number;
    product_name: string;
    barcode: string;
}

interface AvailableLocation {
    id: number;
    code: string;
    row: number;
    column: number;
}

type ModalType = "location" | "shuttle" | "pallet" | "load";

const isTokenInvalid = (data: unknown): boolean =>
	typeof data === "object" &&
	data !== null &&
	(data as { code?: string }).code === "token_not_valid";

function Technician() {
	const navigate = useNavigate();
	const token = getSession()?.access;

	// Settings menu
	const [menuOpen, setMenuOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement>(null);

	// Session timeout
	const [sessionExpired, setSessionExpired] = useState(false);

	// Role Changed
	const [roleChanged, setRoleChanged] = useState(false);

	// Accout deactivated
	const [accountDeactivated, setAccountDeactivated] = useState(false);

	// Password changed by Admin
	const [passwordChangedByAdmin, setPasswordChangedByAdmin] = useState(false);

	// Dashboard data
	const [summary, setSummary] = useState<DashboardSummary | null>(null);
	const [locations, setLocations] = useState<WarehouseLocation[]>([]);
	const [shuttles, setShuttles] = useState<Shuttle[]>([]);
	const [pallets, setPallets] = useState<PalletListItem[]>([]);

	// Single details modal
	const [modalOpen, setModalOpen] = useState(false);
	const [modalType, setModalType] = useState<ModalType>("location");

	const [selectedLocation, setSelectedLocation] =
		useState<WarehouseLocation | null>(null);

	const [selectedShuttle, setSelectedShuttle] =
		useState<Shuttle | null>(null);

	const [selectedPallet, setSelectedPallet] = useState<Pallet | null>(null);
	const [selectedPalletNumber, setSelectedPalletNumber] = useState("");

	const [modalLoading, setModalLoading] = useState(false);
	const [modalError, setModalError] = useState<string | null>(null);

	const closeBtnRef = useRef<HTMLButtonElement>(null);
	const requestRef = useRef(0);

	// Load modal data
	const [availablePallets, setAvailablePallets] = useState<AvailablePallet[]>([]);
	const [products, setProducts] = useState<ProductOption[]>([]);
	const [availableLocations, setAvailableLocations] = useState<AvailableLocation[]>([]);

	const [loadPalletId, setLoadPalletId] = useState("");
	const [loadProductId, setLoadProductId] = useState("");
	const [loadQuantity, setLoadQuantity] = useState("");
	const [loadLocationId, setLoadLocationId] = useState("");

	// Load in progress
	const [loadInProgress, setLoadInProgress] = useState(false);
	const [loadMessage, setLoadMessage] = useState("");

	// Unload in progress
	const [unloadInProgress, setUnloadInProgress] = useState(false);
	const [unloadMessage, setUnloadMessage] = useState("");
	const [unloadError, setUnloadError] = useState<string | null>(null);
	const [unloadCompleted, setUnloadCompleted] = useState(false);


	const [uiBusyShuttleId, setUiBusyShuttleId] = useState<number | null>(null);

	const user = getSession()?.user;
	const fullName =
		`${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim() ||
		user?.username ||
		"User";

	// Lookup maps
	const locationByCode = new Map(
		locations.map((loc) => [loc.code, loc]),
	);

	const storedPalletIds = new Set(
		locations
			.filter((loc) => loc.is_occupied && loc.pallet)
			.map((loc) => loc.pallet!.id),
	);

	// Close settings menu when clicking outside or pressing Escape
	useEffect(() => {
		if (!menuOpen) return;

		const handleClick = (e: MouseEvent) => {
			if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
				setMenuOpen(false);
			}
		};

		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setMenuOpen(false);
		};

		document.addEventListener("mousedown", handleClick);
		document.addEventListener("keydown", handleKey);

		return () => {
			document.removeEventListener("mousedown", handleClick);
			document.removeEventListener("keydown", handleKey);
		};
	}, [menuOpen]);

	// Focus modal close button and handle Escape
	useEffect(() => {
		if (!modalOpen) return;

		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") closeModal();
		};

		document.addEventListener("keydown", handleKey);
		closeBtnRef.current?.focus();

		return () => {
			document.removeEventListener("keydown", handleKey);
		};
	}, [modalOpen]);

	// Sending the request every 5 seconds
	useEffect(() => {
		checkUserProfile();
		const interval = setInterval(() => {
			checkUserProfile()
		}, 5000);

		return () => clearInterval(interval)
	  
	}, [token, roleChanged, sessionExpired, accountDeactivated, passwordChangedByAdmin])

	const handleSessionOk = () => {
		setSessionExpired(false);
		clearSession();
		navigate("/", { replace: true });
	};

	const handleRoleChangeOk = () => {
		setRoleChanged(false);
		clearSession();
		navigate("/", { replace: true });
	};

	const handleAccountDeactivatedOk = () => {
		setAccountDeactivated(false);
		clearSession();
		navigate("/", { replace: true });
	};

	const handlePasswordChangedOk = async () => {
		try {
			const response = await fetch(PASSWORD_CHANGE_ACKNOWLEDGE_URL, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${token}`,
				},
			});

			if (!response.ok) {
				console.log("Password acknowledgment failed:", response.status);
			}
		} catch (error) {
			console.log("Could not acknowledge password change:", error);
		} finally {
			setPasswordChangedByAdmin(false);
			clearSession();
			navigate("/", { replace: true });
		}
	};

	// Checks the profile for any change
	const checkUserProfile = async () => {
		if (!token || roleChanged || sessionExpired || accountDeactivated || passwordChangedByAdmin) return;
		console.log("CheckUserProfile()")
		try {
			const userProfileRes = await fetch(PROFILE_URL, {
				method: "GET",
				headers: {
					Authorization: `Bearer ${token}`,
				}
			});	
			const userProfileData = await userProfileRes.json()

			if (userProfileRes.status === 401 || userProfileData.message === "Your account is deactivated.") {
				setAccountDeactivated(true);
				return;
			}

			if (isTokenInvalid(userProfileData)) {
				setSessionExpired(true);
				return;
			}
			if (!userProfileRes.ok) {
				console.log("User profile check failed: ", userProfileRes.status, userProfileData)
				return;
			}
			if (userProfileData.role !== user?.role) {
				setRoleChanged(true)
			}

			if (userProfileData.password_changed_by_admin) {
				setPasswordChangedByAdmin(true);
				return;
			}
		} 
		catch (error) {
			console.log("Faied checking user profile: ", error)
		}
	}

	const handleProfile = () => {
		setMenuOpen(false);
	};

	const handleLogout = () => {
		setMenuOpen(false);
		clearSession();
		navigate("/", { replace: true });
	};

	const closeModal = () => {
		if (unloadInProgress || loadInProgress) return;
		requestRef.current++;
		setModalOpen(false);
		setModalLoading(false);
		setModalError(null);
		setSelectedLocation(null);
		setSelectedShuttle(null);
		setSelectedPallet(null);
		setSelectedPalletNumber("");
	};

	// Open location details using the data already loaded for the map
	const handleCellClick = (location?: WarehouseLocation) => {
		if (!location) return;

		requestRef.current++;

		// Clear messages from the previous unload operation.
		setUnloadMessage("");
		setUnloadError(null);
		setUnloadCompleted(false);

		setSelectedLocation(location);
		setSelectedShuttle(null);
		setSelectedPallet(null);
		setModalError(null);
		setModalLoading(false);
		setModalType("location");
		setModalOpen(true);
	};

	// Open shuttle details
	const handleShuttleClick = (shuttle: Shuttle) => {
		requestRef.current++;

		// Clear messages from the previous unload operation.
		setUnloadMessage("");
		setUnloadError(null);
		setUnloadCompleted(false);
		setSelectedLocation(null);
		setSelectedPallet(null);
		setSelectedShuttle(shuttle);
		setModalError(null);
		setModalLoading(false);
		setModalType("shuttle");
		setModalOpen(true);
	};

	// Fetch and display pallet details
	const handlePalletClick = async (pallet: PalletListItem) => {
		const requestId = ++requestRef.current;
		// Clear messages from the previous unload operation.
		setUnloadMessage("");
		setUnloadError(null);
		setUnloadCompleted(false);

		setSelectedPalletNumber(pallet.pallet_number);
		setSelectedPallet(null);
		setSelectedLocation(null);
		setSelectedShuttle(null);
		setModalError(null);
		setModalLoading(true);
		setModalType("pallet");
		setModalOpen(true);

		try {
			const res = await fetch(
				`${DASHBAORD_PALLETS_LIST_URL}/${pallet.id}`,
				{
					method: "GET",
					headers: {
						Authorization: `Bearer ${token}`,
					},
				},
			);

			const data = await res.json();

			// Ignore an old response if another modal/request was opened
			if (requestId !== requestRef.current) return;

			if (isTokenInvalid(data)) {
				setModalOpen(false);
				setSessionExpired(true);
				return;
			}

			if (!res.ok) {
				console.log("Pallet details request failed:", res.status, data);
				setModalError(
					`Could not load ${pallet.pallet_number} (error ${res.status}).`,
				);
				return;
			}

			setSelectedPallet(data);
		} catch (error) {
			if (requestId !== requestRef.current) return;

			console.log("Could not reach the server:", error);
			setModalError("Could not reach the server.");
		} finally {
			if (requestId === requestRef.current) {
				setModalLoading(false);
			}
		}
	};

	const handleLoadClick = async () => {
		const requestId = ++requestRef.current;

		setLoadMessage("");
		// setLoadError(null);
		setLoadInProgress(false);

		setModalType("load");
		setModalOpen(true);
		setModalLoading(true);
		setModalError(null);

		// Reset previous form values
		setLoadPalletId("");
		setLoadProductId("");
		setLoadQuantity("");
		setLoadLocationId("");

		try {
			const options = {
				method: "GET",
				headers: {
					Authorization: `Bearer ${token}`,
				},
			};

			const [palletRes, productRes, locationRes] = await Promise.all([
				fetch(AVAILABLE_PALLETS_URL, options),
				fetch(AVAILABLE_PRODUCTS_URL, options),
				fetch(AVAILABLE_LOCATIONS_URL, options),
			]);

			const [palletData, productData, locationData] = await Promise.all([
				palletRes.json(),
				productRes.json(),
				locationRes.json(),
			]);

			if (requestId !== requestRef.current) return;

			if (
				[palletData, productData, locationData].some(isTokenInvalid)
			) {
				setModalOpen(false);
				setSessionExpired(true);
				return;
			}

			if (!palletRes.ok || !productRes.ok || !locationRes.ok) {
				console.log("Load dropdown request failed:", {
					palletData,
					productData,
					locationData,
				});

				setModalError("Could not load the information required for loading.");
				return;
			}

			setAvailablePallets(palletData.pallets ?? []);
			setProducts(productData.products ?? []);
			setAvailableLocations(locationData.locations ?? []);

		} catch (error) {
			if (requestId !== requestRef.current) return;

			console.log("Could not fetch load information:", error);
			setModalError("Could not reach the server.");
		} finally {
			if (requestId === requestRef.current) {
				setModalLoading(false);
			}
		}
	};

	const selectedProduct = products.find(
		(product) => product.id === Number(loadProductId)
	);

	const selectedLoadPallet = availablePallets.find(
		(pallet) => pallet.id === Number(loadPalletId)
	);

	const handleLoadSubmit = async () => {
		const pallet = selectedLoadPallet;
		const product = selectedProduct;
		const location = availableLocations.find((loc) => loc.id === Number(loadLocationId));

		const quantity = Number(loadQuantity);

		if (loadInProgress || unloadInProgress) return;

		if (!pallet || !product || !location) {
			setModalError("Select a pallet, product, and storage loction.");
			return;
		}

		if (!Number.isInteger(quantity) || quantity <= 0) {
			setModalError("Quantity must be a positive number.");
			return;
		}

		if (quantity > pallet.capacity) {
			setModalError(`Quantity cannot exceed pallet capacity (${pallet.capacity}).`);
			return;
		}

		const loadData = {
			pallet_id: pallet.id,
			pallet_number: pallet.pallet_number,
			product_id: product.id,
			product_name: product.product_name,
			barcode: product.barcode,
			quantity: quantity,
			destination_id: location.id,
			destination_code: location.code,
		};

		console.log("LOAD SUBMISSION:", loadData);

		const shuttleToUse = shuttles.filter((shuttle) => shuttle.status === 'IDLE').sort((a, b) => a.id - b.id)[0];
		if (!shuttleToUse) {
			setModalError("No Shuttles available.")
			return
		}

		setUiBusyShuttleId(shuttleToUse.id);
		setLoadInProgress(true)
		setLoadMessage("")
		setModalError(null);

		const progMessages = [
			`Shuttle ${shuttleToUse.id} bringing in pallet ${pallet.pallet_number} to A1 ...`,
			`Product ${product.product_name} is being loaded on the pallet ...`,
			`Shuttle taking pallet to the location ${location.code} ...`,
			`Loading ${quantity} units of ${product.product_name} ...`,
			"Updating the inventory ..."
		]

		const progSequence = async () => {
			for (let i = 0; i < progMessages.length; i++) {
				setLoadMessage(progMessages[i]);

				await new Promise(resolve => setTimeout(resolve, 3000));
			}
		};

		try {
			const loadRes = fetch(LOAD_PALLET_URL, {
				method: 'POST',
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(loadData),
			}).then(async (response) => {
				const data = await response.json()
				if (!response.ok) {
					throw new Error(data.error || data.message || "Unable to load the pallet");
				}
				return data;
			});

			const [data] = await Promise.all([loadRes, progSequence()]);
			setLoadMessage(`Pallet ${data.pallet_number} loaded at ${data.location_code}`);
			await new Promise((resolve) => setTimeout(resolve, 2500));
			setModalOpen(false)
		} 
		catch (error) {
			setModalError(error instanceof Error ? error.message : "Something went wrong while loading.");
			setLoadMessage("");
		}
		finally {
			await fetchSummary();
			setUiBusyShuttleId(null);
			setLoadInProgress(false);

		}
	};

	// Handling the unload of pallets
	const handleUnload = async (location: WarehouseLocation) => {
		if (unloadInProgress || !location.is_occupied || !location.pallet){
			return
		}

		const palletId = location.pallet?.id;
		const palletNumber = location.pallet?.pallet_number;
		const locationId = location.id;
		const locationCode = location.code;

		// Select the first available shuttle, matching backend reservation order.
		const shuttleToUse = shuttles
			.filter((shuttle) => shuttle.status === "IDLE")
			.sort((a, b) => a.id - b.id)[0];

		setUiBusyShuttleId(shuttleToUse?.id ?? null);

		setUnloadInProgress(true);
		setUnloadCompleted(false)
		setUnloadError(null);
		setUnloadMessage("Shuttle bringing in the pallet ...")

		const progMessages = [
			`Shuttle bringing in the pallet ${palletNumber} from ${locationCode} ...`,
			'Pallet at A1 ...',
			'Unloading the product ...'
		];

		const progSequence = async () => {
			for (let i = 1; i < progMessages.length; i++) {
				await new Promise(resolve => setTimeout(resolve, 3000));
				setUnloadMessage(progMessages[i])
			}
		}

		try {
			const unloadRes = fetch(UNLOAD_PALLET_URL, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(location)
			}).then(async response => {
				const unloadData = await response.json();
				if (!response.ok) {
					throw new Error (unloadData.error || unloadData.message || "Unable to load the pallet");
				}
				return unloadData
			});

			const [data] = await Promise.all([unloadRes, progSequence()]);

			setSelectedLocation({
				...location,
				is_occupied: false,
				pallet: null,
			})
			setUnloadMessage(`Pallet ${palletNumber} is FREE`)
			await new Promise(resolve => setTimeout(resolve, 2500));
			setUnloadMessage(`Storage Location ${locationCode} is FREE`)
			setUnloadCompleted(true)


		} 
		catch (error) {
			// clearInterval(progTimer)
			setUnloadError(
				error instanceof Error ? error.message : "Something has gone wrong"
			);
			setUnloadMessage("");
		}
		finally {
			// clearInterval(progTimer);

			// Refreshing the shuttle status even if operation failed
			await fetchSummary()
			setUiBusyShuttleId(null)
			setUnloadInProgress(false)
		}
	}

	// Fetch dashboard data
	const fetchSummary = async () => {
		const options = {
			method: "GET",
			headers: {
				Authorization: `Bearer ${token}`,
			},
		};

		try {
			const [
				summaryRes,
				locationRes,
				shuttlesRes,
				palletsRes,
			] = await Promise.all([
				fetch(DASHBOARD_SUMMARY_URL, options),
				fetch(DASHBOARD_LOCATIONS_URL, options),
				fetch(DASHBOARD_SHUTTLES_URL, options),
				fetch(DASHBAORD_PALLETS_LIST_URL, options),
			]);

			const [
				summaryData,
				locationData,
				shuttlesData,
				palletsData,
			] = await Promise.all([
				summaryRes.json(),
				locationRes.json(),
				shuttlesRes.json(),
				palletsRes.json(),
			]);

			if (
				[summaryData, locationData, shuttlesData, palletsData].some(
					isTokenInvalid,
				)
			) {
				setSessionExpired(true);
				return;
			}

			if (summaryRes.ok) {
				setSummary(summaryData);
			} else {
				console.log(
					"Summary request failed:",
					summaryRes.status,
					summaryData,
				);
			}

			if (locationRes.ok) {
				setLocations(locationData.locations ?? []);
			} else {
				console.log(
					"Location request failed:",
					locationRes.status,
					locationData,
				);
			}

			if (shuttlesRes.ok) {
				setShuttles(shuttlesData.shuttles ?? []);
			} else {
				console.log(
					"Shuttles request failed:",
					shuttlesRes.status,
					shuttlesData,
				);
			}

			if (palletsRes.ok) {
				setPallets(palletsData.pallets ?? []);
			} else {
				console.log(
					"Pallets request failed:",
					palletsRes.status,
					palletsData,
				);
			}
		} catch (error) {
			console.log("Could not reach the server:", error);
		}
	};

	useEffect(() => {
		fetchSummary();

		// implementing 5 second polling
		const interval = setInterval(() => {
			fetchSummary();
		}, 5000);

		return () => clearInterval(interval)
	}, []);

	const formatDateTime = (iso?: string): string => {
		if (!iso) return "--";

		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return "--";

		return d.toLocaleString("en-GB", {
			day: "numeric",
			month: "long",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		});
	};

	// const handleLoadClick = () => {
	// 	console.log("LOAD button click");
	// };

	return (
		<div className={styles["dash-shell"]}>
			<div className={styles["dash-main"]}>
				<header className={styles["topbar"]}>
					<div className={styles["menu-wrap"]} ref={menuRef}>
						<button
							type="button"
							className={menuOpen
								? `${styles["icon-btn"]} ${styles["icon-btn-open"]}`
								: styles["icon-btn"]}
							aria-label="Settings"
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							onClick={() => setMenuOpen((open) => !open)}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M9.96 4.89 L10.44 2.12 L13.56 2.12 L14.04 4.89 L15.59 5.53 L17.88 3.91 L20.09 6.12 L18.47 8.41 L19.11 9.96 L21.88 10.44 L21.88 13.56 L19.11 14.04 L18.47 15.59 L20.09 17.88 L17.88 20.09 L15.59 18.47 L14.04 19.11 L13.56 21.88 L10.44 21.88 L9.96 19.11 L8.41 18.47 L6.12 20.09 L3.91 17.88 L5.53 15.59 L4.89 14.04 L2.12 13.56 L2.12 10.44 L4.89 9.96 L5.53 8.41 L3.91 6.12 L6.12 3.91 L8.41 5.53 Z" />
								<circle cx="12" cy="12" r="3" />
							</svg>
						</button>

						{menuOpen && (
							<div className={styles["dropdown"]} role="menu">
								<div className={styles["dropdown-user"]}>
									<strong>{fullName}</strong>
									<span>{user?.role}</span>
								</div>

								<button
									type="button"
									role="menuitem"
									className={styles["dropdown-item"]}
									onClick={handleProfile}
								>
									Profile
								</button>

								<button
									type="button"
									role="menuitem"
									className={`${styles["dropdown-item"]} ${styles["dropdown-item-last"]}`}
									onClick={handleLogout}
								>
									Logout
								</button>
							</div>
						)}
					</div>
				</header>

				<section className={styles["stats"]}>
					<div className={`${styles["card"]} ${styles["stat"]}`}>
						<div className={styles["stat-item"]}>
							<strong>{summary?.total_storage_locations ?? "--"}</strong>
							<span>Total Storage Locations</span>
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["stat"]}`}>
						<div className={styles["stat-item"]}>
							<strong>{summary?.occupied_locations ?? "--"}</strong>
							<span>Occupied Locations</span>
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["stat"]}`}>
						<div className={styles["stat-item"]}>
							<strong>{summary?.free_locations ?? "--"}</strong>
							<span>Free Locations</span>
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["stat"]}`}>
						<div className={styles["stat-item"]}>
							<strong>
								{summary ? `${summary.occupied_percentage}%` : "--"}
							</strong>
							<span>Occupancy Percentage</span>
						</div>
					</div>

					<button
						type="button"
						className={`${styles["card"]} ${styles["stat"]} ${styles["load-btn"]}`}
						onClick={handleLoadClick}
					>
						<strong>LOAD</strong>
					</button>
				</section>

				<section className={styles["technician-grid"]}>
					<div className={`${styles["card"]} ${styles["overview"]}`}>
						<div className={`${styles["card-head"]} ${styles["card-head-split"]}`}>
							<span className={styles["map-summary"]}>
								Free {summary?.free_locations ?? "--"} · Occupied{" "}
								{summary?.occupied_locations ?? "--"}
							</span>
							<h2>Warehouse Map</h2>
						</div>

						<div className={styles["overview-body"]}>
							<div
								className={styles["map-grid"]}
								role="group"
								aria-label="Warehouse floor"
							>
								<span />

								{columns.map((col) => (
									<span className={styles["map-axis"]} key={col}>
										{col}
									</span>
								))}

								{rows.map((row) => (
									<Fragment key={row}>
										<span className={styles["map-axis"]}>{row}</span>

										{columns.map((col) => {
											const id = `${col}${row}`;
											const location = locationByCode.get(id);
											const isTransfer = id === TRANSFER_POINT;
											const isOccupied = location?.is_occupied ?? false;

											const state = isTransfer
												? "transfer"
												: isOccupied
													? "occupied"
													: "free";

											const statusText = isTransfer
												? "Transfer"
												: isOccupied
													? "Occupied"
													: "Free";

											const tooltip = location?.pallet
												? `${location.pallet.product_name} (${location.pallet.pallet_number}) · Qty ${location.pallet.quantity}`
												: id;

											return (
												<button
													type="button"
													className={[styles["map-cell"], styles[`map-cell-${state}`]].join(" ")}
													key={id}
													title={tooltip}
													aria-label={`${id}: ${statusText}`}
													disabled={isTransfer}
													onClick={() => handleCellClick(location)}
												>
													<strong>{id}</strong>
													<span>{statusText}</span>
												</button>
											);
										})}
									</Fragment>
								))}
							</div>

							<div className={styles["overview-legend"]}>
								<span>
									<i className={`${styles["swatch"]} ${styles["swatch-free"]}`} /> Free
								</span>
								<span>
									<i className={`${styles["swatch"]} ${styles["swatch-occupied"]}`} /> Occupied
								</span>
								<span>
									<i className={`${styles["swatch"]} ${styles["swatch-transfer"]}`} /> Transfer point (A1)
								</span>
							</div>
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["sellers"]}`}>
						<div className={styles["card-head"]}>
							<h2>Shuttle Information</h2>
						</div>

						<ul className={styles["shuttle-list"]}>
							{shuttles.length === 0 ? (
								<li className={styles["shuttle-empty"]}>
									No shuttles found.
								</li>
							) : (
								shuttles.map((shuttle) => {
									const displayStatus =
										uiBusyShuttleId === shuttle.id
											? "BUSY"
											: shuttle.status;

									return (
										<li key={shuttle.id}>
											<button
												type="button"
												className={styles["shuttle-btn"]}
												onClick={() => handleShuttleClick(shuttle)}
											>
												<div>
													<strong>{shuttle.shuttle_number}</strong>

													<span
														className={[
															styles["shuttle-status"],
															styles[`shuttle-status-${displayStatus.toLowerCase()}`],
														].join(" ")}
													>
														{displayStatus}
													</span>
												</div>

												<div className={styles["shuttle-battery"]}>
													<strong>
														{shuttle.battery_percentage}%
													</strong>
													<span>Battery</span>
												</div>
											</button>
										</li>
									);
								})
							)}
						</ul>
					</div>

					<div className={`${styles["card"]} ${styles["pallets"]}`}>
						<div className={styles["card-head"]}>
							<h2>Pallet Information</h2>
						</div>

						<div className={styles["pallet-grid"]}>
							{pallets.length === 0 ? (
								<p className={styles["pallet-empty"]}>No pallets found.</p>
							) : (
								pallets.map((pallet) => {
									const inStorage = storedPalletIds.has(pallet.id);

									return (
										<button
											key={pallet.id}
											type="button"
											onClick={() => handlePalletClick(pallet)}
											className={[
												styles["pallet-item"],
												inStorage
													? styles["pallet-item-stored"]
													: styles["pallet-item-free"],
											].join(" ")}
											title={`${pallet.pallet_number} · ${
												inStorage ? "In storage" : "Free"
											}`}
										>
											{pallet.pallet_number}
										</button>
									);
								})
							)}
						</div>

						<div className={`${styles["overview-legend"]} ${styles["pallet-legend"]}`}>
							<span>
								<i className={`${styles["swatch"]} ${styles["swatch-occupied"]}`} /> In storage
							</span>
							<span>
								<i className={`${styles["swatch"]} ${styles["swatch-free"]}`} /> Free
							</span>
						</div>
					</div>
				</section>
			</div>

			{/* Single details modal */}
			{modalOpen && (
				<div className={styles["modal-backdrop"]} onMouseDown={closeModal}>
					<div
						className={styles["modal"]}
						role="dialog"
						aria-modal="true"
						aria-labelledby="details-modal-title"
						onMouseDown={(e) => e.stopPropagation()}
					>
						<div className={styles["modal-head"]}>
							<h2 id="details-modal-title">
								{modalType === "location" &&
									`Location ${selectedLocation?.code ?? ""}`}

								{modalType === "shuttle" &&
									`Shuttle ${selectedShuttle?.shuttle_number ?? ""}`}

								{modalType === "pallet" &&
									`Pallet ${selectedPalletNumber}`}
							</h2>

							<button
								ref={closeBtnRef}
								type="button"
								className={`${styles["icon-btn"]} ${styles["modal-close"]}`}
								aria-label="Close"
								onClick={closeModal}
							>
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<path d="M6 6l12 12M18 6L6 18" />
								</svg>
							</button>
						</div>

						<div className={styles["modal-body"]}>
							{/* Location details */}
							{modalType === "location" && selectedLocation && (
							<>
								{/* Location Section */}
								<section className={styles["modal-section"]}>
								<h3>
									Location
									<span
									className={[
										styles["modal-badge"],
										selectedLocation.is_occupied
											? styles["modal-badge-occupied"]
											: styles["modal-badge-free"],
									].join(" ")}
									>
									{selectedLocation.is_occupied ? "Occupied" : "Free"}
									</span>
								</h3>

								<dl>
									<div>
									<dt>ID</dt>
									<dd>{selectedLocation.id}</dd>
									</div>
									<div>
									<dt>Code</dt>
									<dd>{selectedLocation.code}</dd>
									</div>
									<div>
									<dt>Row</dt>
									<dd>{selectedLocation.row}</dd>
									</div>
									<div>
									<dt>Column</dt>
									<dd>{selectedLocation.column}</dd>
									</div>
									<div>
									<dt>Type</dt>
									<dd>{selectedLocation.location_type}</dd>
									</div>
								</dl>
								</section>

								{/* Pallet Section */}
								<section className={styles["modal-section"]}>
								<h3>Pallet</h3>

								{selectedLocation.pallet ? (
									<dl>
									<div>
										<dt>Pallet number</dt>
										<dd>{selectedLocation.pallet.pallet_number}</dd>
									</div>
									<div>
										<dt>Product</dt>
										<dd>{selectedLocation.pallet.product_name}</dd>
									</div>
									<div>
										<dt>Barcode</dt>
										<dd>{selectedLocation.pallet.barcode}</dd>
									</div>
									<div>
										<dt>Quantity</dt>
										<dd>{selectedLocation.pallet.quantity}</dd>
									</div>
									</dl>
								) : (
									<p className={styles["modal-note"]}>No pallet in this location.</p>
								)}
								{(unloadInProgress || unloadMessage) && (
									<div className={styles["unload-progress"]}>
										<p className={styles["unload-progress-message"]}>
											{unloadInProgress && <span className={styles["progress-spinner"]} />}
											{unloadMessage}
										</p>
									</div>
								)}

								{unloadError && (
									<p className={styles["unload-error"]}>
										{unloadError}
									</p>
								)}
								{selectedLocation.is_occupied && (
									<div className={styles["modal-actions"]}>
										<button
											type="button"
											className={styles["modal-ok"]}
											onClick={() => {
												if (selectedLocation){
													handleUnload(selectedLocation)
												}										
											}}
											disabled={unloadInProgress}
										>
											{unloadInProgress ? "Unloading ..." : "Unload"}
										</button>
									</div>
								)}
								</section>
							</>
							)}

							{/* Shuttle details */}
							{modalType === "shuttle" && selectedShuttle && (
								<section className={styles["modal-section"]}>
									<h3>
										Shuttle
										<span className={[
											styles["modal-badge"],
											styles[`shuttle-status-${(
												uiBusyShuttleId === selectedShuttle.id
													? "BUSY"
													: selectedShuttle.status
											).toLowerCase()}`],
										].join(" ")}>
											{uiBusyShuttleId === selectedShuttle.id
												? "BUSY"
												: selectedShuttle.status}
										</span>
									</h3>

									<dl>
										<div>
											<dt>ID</dt>
											<dd>{selectedShuttle.id}</dd>
										</div>
										<div>
											<dt>Shuttle number</dt>
											<dd>{selectedShuttle.shuttle_number}</dd>
										</div>
										<div>
											<dt>Battery</dt>
											<dd>{selectedShuttle.battery_percentage}%</dd>
										</div>
										<div>
											<dt>Last updated</dt>
											<dd>{formatDateTime(selectedShuttle.updated_at)}</dd>
										</div>
									</dl>

									<div
										className={styles["battery"]}
										role="img"
										aria-label={`Battery ${selectedShuttle.battery_percentage}%`}
									>
										<div
											className={
												selectedShuttle.battery_percentage < 20
													? `${styles["battery-fill"]} ${styles["battery-fill-low"]}`
													: styles["battery-fill"]
											}
											style={{
												width: `${Math.min(
													100,
													Math.max(
														0,
														selectedShuttle.battery_percentage,
													),
												)}%`,
											}}
										/>
									</div>
								</section>
							)}

							{/* Pallet details */}
							{modalType === "pallet" && (
								<>
									{modalLoading && (
										<p className={styles["modal-note"]}>
											Loading pallet information...
										</p>
									)}

									{modalError && (
										<p className={`${styles["modal-note"]} ${styles["modal-error"]}`}>
											{modalError}
										</p>
									)}

									{!modalLoading && selectedPallet && (
										<>
											<section className={styles["modal-section"]}>
												<h3>
													Pallet
													<span
														className={[
															styles["modal-badge"],
															selectedPallet.is_occupied
																? styles["modal-badge-occupied"]
																: styles["modal-badge-free"],
														].join(" ")}
													>
														{selectedPallet.is_occupied
															? "In Storage"
															: "Free"}
													</span>
												</h3>

												<dl>
													<div>
														<dt>ID</dt>
														<dd>{selectedPallet.id}</dd>
													</div>
													<div>
														<dt>Pallet Number</dt>
														<dd>{selectedPallet.pallet_number}</dd>
													</div>
													<div>
														<dt>Capacity</dt>
														<dd>{selectedPallet.capacity}</dd>
													</div>
													{selectedPallet.is_occupied ? (
														<>
															<div>
																<dt>Product</dt>
																<dd>{selectedPallet.product_name || "--"}</dd>
															</div>
															<div>
																<dt>Barcode</dt>
																<dd>{selectedPallet.barcode || "--"}</dd>
															</div>
															<div>
																<dt>Quantity</dt>
																<dd>{selectedPallet.quantity}</dd>
															</div>
														</>
													) : (
														<div>
															<dt>Contents</dt>
															<dd>Empty pallet</dd>
														</div>
													)}

												</dl>
											</section>

											<section className={styles["modal-section"]}>
												<h3>Location</h3>

												{selectedPallet.location ? (
													<dl>
														<div>
															<dt>ID</dt>
															<dd>{selectedPallet.location.id}</dd>
														</div>
														<div>
															<dt>Code</dt>
															<dd>{selectedPallet.location.code}</dd>
														</div>
														<div>
															<dt>Row</dt>
															<dd>{selectedPallet.location.row}</dd>
														</div>
														<div>
															<dt>Column</dt>
															<dd>{selectedPallet.location.column}</dd>
														</div>
													</dl>
												) : (
													<p className={styles["modal-note"]}>
														This pallet is not currently in storage.
													</p>
												)}
											</section>
										</>
									)}
								</>
							)}
							{/* Load modal */}
							{modalType === "load" && "Load Pallet" && (
								<>
									{modalLoading && (
										<p className={styles["modal-note"]}>
											Loading available pallets, products and locations...
										</p>
									)}

									{modalError && (
										<p className={`${styles["modal-note"]} ${styles["modal-error"]}`}>
											{modalError}
										</p>
									)}

									{!modalLoading && !modalError && (
										<form
											className={styles["load-form"]}
											onSubmit={(e) => {
												e.preventDefault();
												handleLoadSubmit();
											}}
										>
											<div className={styles["load-field"]}>
												<label htmlFor="load-pallet">Pallet Number</label>
												<select
													id="load-pallet"
													value={loadPalletId}
													onChange={(e) => setLoadPalletId(e.target.value)}
													required
												>
													<option value="">Select available pallet</option>
													{availablePallets.map((pallet) => (
														<option key={pallet.id} value={pallet.id}>
															{pallet.pallet_number}
														</option>
													))}
												</select>

												{selectedLoadPallet && (
													<span>Capacity: {selectedLoadPallet.capacity}</span>
												)}
											</div>

											<div className={styles["load-field"]}>
												<label htmlFor="load-product">Product Name</label>
												<select
													id="load-product"
													value={loadProductId}
													onChange={(e) => setLoadProductId(e.target.value)}
													required
												>
													<option value="">Select product</option>
													{products.map((product) => (
														<option key={product.id} value={product.id}>
															{product.product_name}
														</option>
													))}
												</select>
											</div>

											<div className={styles["load-field"]}>
												<label htmlFor="load-barcode">Barcode</label>
												<input
													id="load-barcode"
													type="text"
													value={selectedProduct?.barcode ?? ""}
													placeholder="Barcode of the selected product."
													readOnly
												/>
											</div>

											<div className={styles["load-field"]}>
												<label htmlFor="load-quantity">Quantity</label>
												<input
													id="load-quantity"
													type="number"
													min="1"
													max={selectedLoadPallet?.capacity}
													value={loadQuantity}
													onChange={(e) => setLoadQuantity(e.target.value)}
													placeholder="Enter quantity"
													required
												/>
											</div>

											<div className={styles["load-field"]}>
												<label htmlFor="load-location">
													Destination Storage Location
												</label>
												<select
													id="load-location"
													value={loadLocationId}
													onChange={(e) => setLoadLocationId(e.target.value)}
													required
												>
													<option value="">Select destination</option>
													{availableLocations.map((location) => (
														<option key={location.id} value={location.id}>
															{location.code}
														</option>
													))}
												</select>
											</div>
											{(loadInProgress || loadMessage) && (
												<div className={styles["unload-progress"]}>
													<p className={styles["unload-progress-message"]}>
														{loadInProgress && <span className={styles["progress-spinner"]} />}
														{loadMessage}
													</p>
												</div>
											)}
											<div className={styles["modal-actions"]}>
												<button
													type="button"
													className={styles["modal-ok"]}
													onClick={closeModal}
												>
													Cancel
												</button>

												<button
													type="submit"
													className={styles["modal-ok"]}
													disabled={loadInProgress || unloadInProgress}
												>
													{loadInProgress ? "Loading" : "Load"}
												</button>
											</div>
										</form>
									)}
								</>
							)}
						</div>
					</div>
				</div>
			)}
			{/* Password changed modal */}
			{passwordChangedByAdmin && (
				<div className={`${styles["modal-backdrop"]} ${styles["modal-backdrop-top"]}`}>
					<div
						className={`${styles["modal"]} ${styles["modal-small"]}`}
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="password-changed-title"
						aria-describedby="password-changed-text"
					>
						<div className={styles["modal-head"]}>
							<h2 id="password-changed-title">Password Changed</h2>
						</div>

						<div className={styles["modal-body"]}>
							<p id="password-changed-text" className={styles["modal-note"]}>
								Your password has been changed by the administrator.
								Please contact the administrator if you did not expect this change.
							</p>

							<div className={styles["modal-actions"]}>
								<button
									type="button"
									className={styles["modal-ok"]}
									autoFocus
									onClick={handlePasswordChangedOk}
								>
									Okay
								</button>
							</div>
						</div>
					</div>
				</div>
			)}
			{/* Role changed modal */}
			{roleChanged && (
				<div className={`${styles["modal-backdrop"]} ${styles["modal-backdrop-top"]}`}>
					<div
						className={`${styles["modal"]} ${styles["modal-small"]}`}
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="role-change-title"
						aria-describedby="role-change-text"
					>
						<div className={styles["modal-head"]}>
							<h2 id="role-change-title">Role Updated</h2>
						</div>

						<div className={styles["modal-body"]}>
							<p id="role-change-text" className={styles["modal-note"]}>
								Your role has been changed by the administrator.
								Please log in again to access your updated dashboard.
							</p>

							<div className={styles["modal-actions"]}>
								<button
									type="button"
									className={styles["modal-ok"]}
									autoFocus
									onClick={handleRoleChangeOk}
								>
									Okay
								</button>
							</div>
						</div>
					</div>
				</div>
			)}
			{/* Account deactivated modal */}
			{accountDeactivated && (
				<div className={`${styles["modal-backdrop"]} ${styles["modal-backdrop-top"]}`}>
					<div
						className={`${styles["modal"]} ${styles["modal-small"]}`}
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="account-deactivated-title"
						aria-describedby="account-deactivated-text"
					>
						<div className={styles["modal-head"]}>
							<h2 id="account-deactivated-title">Account Deactivated</h2>
						</div>

						<div className={styles["modal-body"]}>
							<p id="account-deactivated-text" className={styles["modal-note"]}>
								Your account has been deactivated by the administrator.
								Please contact the administrator for assistance.
							</p>

							<div className={styles["modal-actions"]}>
								<button
									type="button"
									className={styles["modal-ok"]}
									autoFocus
									onClick={handleAccountDeactivatedOk}
								>
									Okay
								</button>
							</div>
						</div>
					</div>
				</div>
			)}
			{/* Session timed out modal */}
			{sessionExpired && (
				<div className={`${styles["modal-backdrop"]} ${styles["modal-backdrop-top"]}`}>
					<div
						className={`${styles["modal"]} ${styles["modal-small"]}`}
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="session-title"
						aria-describedby="session-text"
					>
						<div className={styles["modal-head"]}>
							<h2 id="session-title">Session timed out</h2>
						</div>

						<div className={styles["modal-body"]}>
							<p id="session-text" className={styles["modal-note"]}>
								Your session has timed out. Please log in again.
							</p>

							<div className={styles["modal-actions"]}>
								<button
									type="button"
									className={styles["modal-ok"]}
									autoFocus
									onClick={handleSessionOk}
								>
									Okay
								</button>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

export default Technician;