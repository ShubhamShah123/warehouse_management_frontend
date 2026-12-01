
import { Fragment, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearSession, getSession } from "../services/auth";
import {
	DASHBOARD_SUMMARY_URL,
	DASHBOARD_LOCATIONS_URL,
	DASHBOARD_SHUTTLES_URL,
	DASHBOARD_OCCUPANCY_HISTORY_URL,
	DASHBAORD_PALLETS_LIST_URL,
	AVAILABLE_PALLETS_URL,
	AVAILABLE_PRODUCTS_URL,
	AVAILABLE_LOCATIONS_URL,
	LOAD_PALLET_URL,
	UNLOAD_PALLET_URL,
	ADMIN_USERS_LIST
} from "../services/api";
import styles from "./Admin.module.css";

const columns = ["A", "B", "C", "D", "E"];
const rows = [1, 2, 3, 4, 5];
const TRANSFER_POINT = "A1";
const STORAGE_TOTAL = 24;

// Pie chart geometry
const PIE_CENTER = 130;
const PIE_RADIUS = 120;
const OCCUPIED_COLOR = "#e06666";
const FREE_COLOR = "#4caf7d";

// Occupancy history line chart geometry
const CHART_W = 400;
const CHART_H = 240;
const CHART_PAD = { top: 14, right: 16, bottom: 30, left: 34 };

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
	barcode: string;
	product_name: string;
	quantity: number;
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

interface CellDetails {
	date: string;
	location: Omit<WarehouseLocation, "pallet">;
	pallet: Pallet | null;
}

interface Shuttle {
	id: number;
	shuttle_number: string;
	status: string;
	battery_percentage: number;
	updated_at: string;
}

interface OccupancyHistoryPoint {
	date: string;
	occupied_locations: number;
	free_locations: number;
	occupied_percentage: number;
}

interface OccupancyHistory {
	requested_days: number;
	total_locations: number;
	history_data: OccupancyHistoryPoint[];
}

interface PalletListItem {
	id: number;
	pallet_number: string;
}

interface PalletDetails {
	date: string;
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

// Loading Pallet Interfaces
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

// All User List interface
interface UserList {
	id: number;
	username: string;
	role: string;
	is_active: boolean;
	first_name: string;
	last_name: string;
}

type ModalType = "cell" | "shuttle" | "pallet" | "load" | "add-user" | "edit-user";

const formatDate = (dateStr?: string): string => {
	if (!dateStr) return "--";

	const [year, month, day] = dateStr.split("-").map(Number);
	if (!year || !month || !day) return "--";

	const getSuffix = (d: number) => {
		if (d >= 11 && d <= 13) return "th";
		switch (d % 10) {
			case 1: return "st";
			case 2: return "nd";
			case 3: return "rd";
			default: return "th";
		}
	};

	const monthName = new Date(year, month - 1, day).toLocaleString("en-GB", {
		month: "long",
	});

	return `${day}${getSuffix(day)} ${monthName}, ${year}`;
};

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

const isTokenInvalid = (data: unknown): boolean =>
	typeof data === "object" &&
	data !== null &&
	(data as { code?: string }).code === "token_not_valid";

const formatShortDate = (dateStr: string): string => {
	const [year, month, day] = dateStr.split("-").map(Number);
	if (!year || !month || !day) return dateStr;

	return new Date(year, month - 1, day).toLocaleString("en-GB", {
		day: "numeric",
		month: "short",
	});
};

function Admin() {
	const navigate = useNavigate();
	const token = getSession()?.access;

	// Dashboard data
	const [summary, setSummary] = useState<DashboardSummary | null>(null);
	const [locations, setLocations] = useState<WarehouseLocation[]>([]);

	// Cell / shuttle / pallet details modal
	const [modalOpen, setModalOpen] = useState(false);
	const [selectedCode, setSelectedCode] = useState("");
	const [cellDetails, setCellDetails] = useState<CellDetails | null>(null);
	const [cellLoading, setCellLoading] = useState(false);
	const [cellError, setCellError] = useState<string | null>(null);
	const cellRequestRef = useRef(0);
	const closeBtnRef = useRef<HTMLButtonElement>(null);

	const [shuttles, setShuttles] = useState<Shuttle[]>([]);
	const [selectedShuttle, setSelectedShuttle] = useState<Shuttle | null>(null);
	const [modalType, setModalType] = useState<ModalType>("cell");

	// Pallet details
	const [palletDetails, setPalletDetails] = useState<PalletDetails | null>(null);
	const [selectedPalletNumber, setSelectedPalletNumber] = useState("");

	// Session timed out modal
	const [sessionExpired, setSessionExpired] = useState(false);

	// Occupancy history
	const [history, setHistory] = useState<OccupancyHistory | null>(null);
	const [historyDays, setHistoryDays] = useState("7");
	const [historyLoading, setHistoryLoading] = useState(false);

	// Loading Pallet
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

	const [uiBusyShuttleId, setUiBusyShuttleId] = useState<number | null>(null);

	// Unload in progress
	const [unloadInProgress, setUnloadInProgress] = useState(false);
	const [unloadMessage, setUnloadMessage] = useState("");
	const [unloadError, setUnloadError] = useState<string | null>(null);
	const [unloadCompleted, setUnloadCompleted] = useState(false);

	// User list
	const [userListData, setUserListData] = useState<UserList[]>([]);

  	// Editing user information
	const [selectedUser, setSelectedUser] = useState<UserList | null>(null);

	const [editUserFirstName, setEditUserFirstName] = useState("");
	const [editUserLastName, setEditUserLastName] = useState("");
	const [editUserRole, setEditUserRole] = useState("AUDITOR");
	const [editUserPassword, setEditUserPassword] = useState("");
	const [editUserActive, setEditUserActive] = useState("Yes");

	// Add User form
	const [newUserFirstName, setNewUserFirstName] = useState("");
	const [newUserLastName, setNewUserLastName] = useState("");
	const [newUsername, setNewUsername] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [newUserRole, setNewUserRole] = useState("");
	const [addUserInProgress, setAddUserInProgress] = useState(false);

	// Showing progress of user edit
	const [editUserInProgress, setEditUserInProgress] = useState(false);

	// Pie colors
	const [pieColors] = useState({
		occupied: OCCUPIED_COLOR,
		free: FREE_COLOR,
	});

	// Settings menu
	const [menuOpen, setMenuOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement>(null);

	const user = getSession()?.user;
	const fullName =
		`${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim() ||
		user?.username ||
		"User";

	// Date picker
	const [selectedDate, setSelectedDate] = useState(
		new Date().toLocaleDateString("en-CA"),
	);

	// Pallets
	const [pallets, setPallets] = useState<PalletListItem[]>([]);

	// Browser Title:
	useEffect(() => {
		const role = getSession()?.user.role ?? "User";
		document.title = `${role} - Dashboard`;
	}, []);
	// Close menu when clicking outside or pressing Escape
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

	// Close details modal on Escape
	useEffect(() => {
		if (!modalOpen) return;

		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") closeModal();
		};

		document.addEventListener("keydown", handleKey);
		closeBtnRef.current?.focus();

		return () => document.removeEventListener("keydown", handleKey);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [modalOpen]);

	const handleProfile = () => {
		setMenuOpen(false);
		console.log("Profile clicked");
		navigate("/profile");
	};

	const handleLogout = () => {
		setMenuOpen(false);
		clearSession();
		navigate("/", { replace: true });
	};

	const handleSessionOk = () => {
		setSessionExpired(false);
		clearSession();
		navigate("/", { replace: true });
	};

	const closeModal = () => {
		if (loadInProgress || unloadInProgress || addUserInProgress || editUserInProgress) return;

		cellRequestRef.current++;
		setModalOpen(false);
		setCellLoading(false);
	};

	const handleShuttleClick = (shuttle: Shuttle) => {
		cellRequestRef.current++;
		setCellLoading(false);
		setCellError(null);
		setCellDetails(null);
		setPalletDetails(null);
		setSelectedShuttle(shuttle);
		setModalType("shuttle");
		setModalOpen(true);
	};

	const handlePalletClick = async (pallet: PalletListItem) => {
		const requestId = ++cellRequestRef.current;
		const date = summary?.date ?? selectedDate;

		setSelectedPalletNumber(pallet.pallet_number);
		setPalletDetails(null);
		setCellDetails(null);
		setCellError(null);
		setCellLoading(true);
		setModalType("pallet");
		setModalOpen(true);

		try {
			const res = await fetch(
				`${DASHBAORD_PALLETS_LIST_URL}/${pallet.id}?date=${encodeURIComponent(date)}`,
				{
					method: "GET",
					headers: { Authorization: `Bearer ${token}` },
				},
			);

			const data = await res.json();

			if (requestId !== cellRequestRef.current) return;

			if (isTokenInvalid(data)) {
				setModalOpen(false);
				setSessionExpired(true);
				return;
			}

			if (!res.ok) {
				console.log("Pallet details request failed:", res.status, data);
				setCellError(
					`Could not load ${pallet.pallet_number} (error ${res.status}).`,
				);
				return;
			}

			setPalletDetails(data);
		} catch (error) {
			if (requestId !== cellRequestRef.current) return;
			console.log("Could not reach the server:", error);
			setCellError("Could not reach the server.");
		} finally {
			if (requestId === cellRequestRef.current) setCellLoading(false);
		}
	};

	const handleCellClick = async (
		code: string,
		location?: WarehouseLocation,
	) => {
		console.log("Cell clicked:", { id: location?.id, code });
		if (!location) return;

		const requestId = ++cellRequestRef.current;
		const date = summary?.date ?? selectedDate;

		// Unload
		setUnloadMessage("");
		setUnloadError(null);
		setUnloadCompleted(false);

		setSelectedCode(code);
		setCellDetails(null);
		setPalletDetails(null);
		setCellError(null);
		setCellLoading(true);
		setModalType("cell");
		setModalOpen(true);

		try {
			const res = await fetch(
				`${DASHBOARD_LOCATIONS_URL}/${location.id}?date=${encodeURIComponent(date)}`,
				{
					method: "GET",
					headers: { Authorization: `Bearer ${token}` },
				},
			);

			const data = await res.json();

			if (requestId !== cellRequestRef.current) return;

			if (isTokenInvalid(data)) {
				setModalOpen(false);
				setSessionExpired(true);
				return;
			}

			if (!res.ok) {
				console.log("Cell details request failed:", res.status, data);
				setCellError(`Could not load ${code} (error ${res.status}).`);
				return;
			}

			setCellDetails(data);
		} catch (error) {
			if (requestId !== cellRequestRef.current) return;
			console.log("Could not reach the server:", error);
			setCellError("Could not reach the server.");
		} finally {
			if (requestId === cellRequestRef.current) setCellLoading(false);
		}
	};

	// Add User click
	const handleAddUserClick = () => {
		setNewUserFirstName("");
		setNewUserLastName("");
		setNewUsername("");
		setNewPassword("");
		setNewUserRole("");

		setCellError(null);
		setCellLoading(false);

		setModalType("add-user");
		setModalOpen(true);
	};

  // Edit User information
  // Edit User click
  const handleEditUserClick = (selected: UserList) => {
	  setSelectedUser(selected);
	  setEditUserFirstName(selected.first_name);
	  setEditUserLastName(selected.last_name);
	  setEditUserRole(selected.role);
	  setEditUserPassword("");
	  setEditUserActive(selected.is_active ? "Yes" : "No");

	  setCellError(null);
	  setCellLoading(false);

	  setModalType("edit-user");
	  setModalOpen(true);

	  
	  
  };

  // Edit User submit - console only for now
	const handleEditUserSubmit = async () => {
		if (!selectedUser || editUserInProgress) return;

		const updatedUser: {
			id: number;
			first_name: string;
			last_name: string;
			username: string;
			role: string;
			is_active: boolean;
			password?: string;
		} = {
			first_name: editUserFirstName.trim(),
			last_name: editUserLastName.trim(),
			role: editUserRole,
			is_active: editUserActive === "Yes",
		};

		if (editUserPassword.trim()) {
			updatedUser.password = editUserPassword;
		}

		setCellError(null);
		setEditUserInProgress(true);
		
		console.log("EDIT USER SUBMISSION:", updatedUser);
		console.log(ADMIN_USERS_LIST + `/${selectedUser.id}`)

		try {
			const updateUserReq = await fetch(`${ADMIN_USERS_LIST}/${selectedUser.id}`,{
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(updatedUser)
			})	

			const updateUserRes = await updateUserReq.json()

			if (isTokenInvalid(updateUserRes)) {
				setSessionExpired(true);
				setModalOpen(false);
				return;
			}

			if (!updateUserReq.ok) {
				console.log("User update failed: ". updateUserReq.status, updateUserRes)
				setCellError(updateUserRes.error||updateUserRes.message||"Failed to update user");
				return;
			}
			console.log("user updated successfully: ", updateUserRes)
			await fetchSummary(selectedDate)
			setModalOpen(false)
			setCellError(null)
			alert("User Updated Successfully")
		} 
		catch (error) {
			console.log("Error updating user: ", error)
			setCellError("Could not reach server");
		}
		finally {
			setEditUserInProgress(false)
		}
	};

	// Add User submit
	const handleAddUserSubmit = async () => {
		if (addUserInProgress) return;
		if (!newUserRole) {
			setCellError("Please select a role.");
			return;
		}
		const newUser = {
			first_name: newUserFirstName.trim(),
			last_name: newUserLastName.trim(),
			username: newUsername.trim(),
			password: newPassword,
			role: newUserRole,
			is_active: true,
		};

		setAddUserInProgress(true);
		setCellError(null);

		try {
			const addUserReq = await fetch(ADMIN_USERS_LIST, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(newUser),
			});

			const addUserRes = await addUserReq.json();

			if (isTokenInvalid(addUserRes)) {
				setSessionExpired(true);
				setModalOpen(false);
				return;
			}

			if (!addUserReq.ok) {
				console.log("User creation failed:", addUserReq.status, addUserRes);
				setCellError(
					addUserRes.error ||
					addUserRes.message ||
					"Unable to create the user."
				);
				return;
			}

			console.log("User created successfully:", addUserRes);

			// Refresh dashboard data, including the updated user list
			await fetchSummary(selectedDate);

			// Close modal after successful creation and refresh
			setModalOpen(false);

		} catch (error) {
			console.log("Could not create user:", error);
			setCellError("Could not reach the server.");
		} finally {
			setAddUserInProgress(false);
		}
	};

	// Fetch occupancy history using the supplied date
	const fetchHistory = async (days: string, date: string) => {
		if (!date) return;

		setHistoryLoading(true);

		try {
			const res = await fetch(
				`${DASHBOARD_OCCUPANCY_HISTORY_URL}?days=${encodeURIComponent(days)}&query_date=${encodeURIComponent(date)}`,
				{
					method: "GET",
					headers: { Authorization: `Bearer ${token}` },
				},
			);

			const data = await res.json();

			if (isTokenInvalid(data)) {
				setSessionExpired(true);
				return;
			}

			if (res.ok) {
				setHistory(data);
			} else {
				console.log("Occupancy history request failed:", res.status, data);
			}
		} catch (error) {
			console.log("Could not reach the server:", error);
		} finally {
			setHistoryLoading(false);
		}
	};

	// Fetch summary, locations, shuttles, pallets, and users
	const fetchSummary = async (date: string) => {
		if (!date) return;

		const query = `?date=${encodeURIComponent(date)}`;
		const options = {
			method: "GET",
			headers: { Authorization: `Bearer ${token}` },
		};

		try {
			const [summaryRes, locationsRes, shuttlesRes, palletsRes, usersListRes] = await Promise.all([
				fetch(`${DASHBOARD_SUMMARY_URL}${query}`, options),
				fetch(`${DASHBOARD_LOCATIONS_URL}${query}`, options),
				fetch(`${DASHBOARD_SHUTTLES_URL}${query}`, options),
				fetch(`${DASHBAORD_PALLETS_LIST_URL}`, options),
				fetch(`${ADMIN_USERS_LIST}`, options),
			]);

			const [summaryData, locationsData, shuttlesData, palletsData, usersListData] = await Promise.all([
				summaryRes.json(),
				locationsRes.json(),
				shuttlesRes.json(),
				palletsRes.json(),
				usersListRes.json(),
			]);

			if (
				[summaryData, locationsData, shuttlesData, palletsData, usersListData].some(isTokenInvalid)
			) {
				setSessionExpired(true);
				return;
			}

			if (usersListRes.ok) {
				setUserListData(usersListData.results ?? []);
			} else {
				console.log("No user found:", usersListRes.status, usersListData);
			}

			if (palletsRes.ok) {
				setPallets(palletsData.pallets ?? []);
			} else {
				console.log("Pallets request failed:", palletsRes.status, palletsData);
			}

			if (shuttlesRes.ok) {
				setShuttles(shuttlesData.shuttles ?? []);
			} else {
				console.log("Shuttles request failed:", shuttlesRes.status, shuttlesData);
			}

			if (summaryRes.ok) {
				setSummary(summaryData);
			} else {
				console.log("Summary request failed:", summaryRes.status, summaryData);
			}

			if (locationsRes.ok) {
				setLocations(locationsData.locations ?? []);
			} else {
				console.log(
					"Locations request failed:",
					locationsRes.status,
					locationsData,
				);
			}

			// Pass the submitted date directly
			await fetchHistory(historyDays, date);
		} catch (error) {
			console.log("Could not reach the server:", error);
		}
	};

	// Load today's data automatically
	useEffect(() => {
		fetchSummary(selectedDate);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const handleDateSubmit = () => {
		fetchSummary(selectedDate);
	};

	const selectedProduct = products.find(
		(product) => product.id === Number(loadProductId)
	);

	const selectedLoadPallet = availablePallets.find(
		(pallet) => pallet.id === Number(loadPalletId)
	);

	const handleLoadClick = async () => {
		const requestId = ++cellRequestRef.current;

		setLoadMessage("");
		setLoadInProgress(false);

		setModalType("load");
		setModalOpen(true);
		setCellLoading(true);
		setCellError(null);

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

			if (requestId !== cellRequestRef.current) return;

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

				setCellError("Could not load the information required for loading.");
				return;
			}

			setAvailablePallets(palletData.pallets ?? []);
			setProducts(productData.products ?? []);
			setAvailableLocations(locationData.locations ?? []);

		} catch (error) {
			if (requestId !== cellRequestRef.current) return;

			console.log("Could not fetch load information:", error);
			setCellError("Could not reach the server.");
		} finally {
			if (requestId === cellRequestRef.current) {
				setCellLoading(false);
			}
		}
	};

	// Handling load submit
	const handleLoadSubmit = async () => {
		const pallet = selectedLoadPallet;
		const product = selectedProduct;

		const location = availableLocations.find(
			(loc) => loc.id === Number(loadLocationId)
		);

		const quantity = Number(loadQuantity);

		if (loadInProgress) return;

		if (!pallet || !product || !location) {
			setCellError("Select a pallet, product, and storage location.");
			return;
		}

		if (!Number.isInteger(quantity) || quantity <= 0) {
			setCellError("Quantity must be a positive number.");
			return;
		}

		if (quantity > pallet.capacity) {
			setCellError(
				`Quantity cannot exceed pallet capacity (${pallet.capacity}).`
			);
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

		// Select the first available shuttle
		const shuttleToUse = shuttles
			.filter((shuttle) => shuttle.status === "IDLE")
			.sort((a, b) => a.id - b.id)[0];

		if (!shuttleToUse) {
			setCellError("No shuttles available.");
			return;
		}

		setUiBusyShuttleId(shuttleToUse.id);
		setLoadInProgress(true);
		setLoadMessage("");
		setCellError(null);

		const progMessages = [
			`Shuttle ${shuttleToUse.shuttle_number} bringing in pallet ${pallet.pallet_number} to A1 ...`,
			`Product ${product.product_name} is being loaded on the pallet ...`,
			`Shuttle taking pallet to location ${location.code} ...`,
			`Loading ${quantity} units of ${product.product_name} ...`,
			"Updating the inventory ...",
		];

		const progSequence = async () => {
			for (let i = 0; i < progMessages.length; i++) {
				setLoadMessage(progMessages[i]);
				await new Promise((resolve) => setTimeout(resolve, 3000));
			}
		};

		try {
			const loadRes = fetch(LOAD_PALLET_URL, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(loadData),
			}).then(async (response) => {
				const data = await response.json();

				if (isTokenInvalid(data)) {
					setSessionExpired(true);
					throw new Error("Your session has expired. Please log in again.");
				}

				if (!response.ok) {
					throw new Error(
						data.error || data.message || "Unable to load the pallet."
					);
				}

				return data;
			});

			const [data] = await Promise.all([
				loadRes,
				progSequence(),
			]);

			setLoadMessage(
				`Pallet ${data.pallet_number} loaded at ${data.location_code}`
			);

			await new Promise((resolve) => setTimeout(resolve, 2500));

			setModalOpen(false);

		} catch (error) {
			setCellError(
				error instanceof Error
					? error.message
					: "Something went wrong while loading."
			);
			setLoadMessage("");

		} finally {
			// Refresh dashboard data after the operation
			await fetchSummary(selectedDate);

			setUiBusyShuttleId(null);
			setLoadInProgress(false);
		}
	};

	const handleUnload = async () => {
		if (!cellDetails) return;

		// Build the same WarehouseLocation shape that Technician sends to the backend
		const location: WarehouseLocation = {
			...cellDetails.location,
			pallet: cellDetails.pallet,
		};

		if (unloadInProgress || !location.is_occupied || !location.pallet) {
			return;
		}

		const palletNumber = location.pallet?.pallet_number;
		const locationCode = location.code;

		// Select the first available shuttle, matching backend reservation order.
		const shuttleToUse = shuttles
			.filter((shuttle) => shuttle.status === "IDLE")
			.sort((a, b) => a.id - b.id)[0];

		setUiBusyShuttleId(shuttleToUse?.id ?? null);

		setUnloadInProgress(true);
		setUnloadCompleted(false);
		setUnloadError(null);
		setUnloadMessage("Shuttle bringing in the pallet ...");

		const progMessages = [
			`Shuttle bringing in the pallet ${palletNumber} from ${locationCode} ...`,
			"Pallet at A1 ...",
			"Unloading the product ...",
		];

		const progSequence = async () => {
			for (let i = 1; i < progMessages.length; i++) {
				await new Promise((resolve) => setTimeout(resolve, 3000));
				setUnloadMessage(progMessages[i]);
			}
		};

		try {
			const unloadRes = fetch(UNLOAD_PALLET_URL, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(location),
			}).then(async (response) => {
				const unloadData = await response.json();
				if (!response.ok) {
					throw new Error(
						unloadData.error || unloadData.message || "Unable to load the pallet",
					);
				}
				return unloadData;
			});

			const [data] = await Promise.all([unloadRes, progSequence()]);

			// Update the selected location after successful unload
			setCellDetails({
				...cellDetails,
				location: {
					...cellDetails.location,
					is_occupied: false,
				},
				pallet: null,
			});

			setUnloadMessage(`Pallet ${palletNumber} is FREE`);
			await new Promise((resolve) => setTimeout(resolve, 2500));
			setUnloadMessage(`Storage Location ${locationCode} is FREE`);
			setUnloadCompleted(true);
		} catch (error) {
			setUnloadError(
				error instanceof Error ? error.message : "Something has gone wrong",
			);
			setUnloadMessage("");
		} finally {
			// Refresh shuttle status and dashboard data
			await fetchSummary(selectedDate);
			setUiBusyShuttleId(null);
			setUnloadInProgress(false);
		}
	};

	// Counts
	const totalLocations = Number(summary?.total_storage_locations ?? 0);
	const occupiedLocationsCount = Number(summary?.occupied_locations ?? 0);
	const freeLocationsCount = Number(summary?.free_locations ?? 0);

	const occupiedCount = summary ? occupiedLocationsCount : 0;
	const freeCount = summary ? freeLocationsCount : STORAGE_TOTAL;

	const locationByCode = new Map(
		locations.map((loc) => [loc.code, loc]),
	);

	const storedPalletIds = new Set(
		locations
			.filter((loc) => loc.is_occupied && loc.pallet)
			.map((loc) => loc.pallet!.id),
	);

	// Pie chart calculations
	const occupiedFraction =
		totalLocations > 0
			? Math.min(1, Math.max(0, occupiedLocationsCount / totalLocations))
			: 0;

	const occupiedAngle = occupiedFraction * 2 * Math.PI;

	const endX = PIE_CENTER + PIE_RADIUS * Math.sin(occupiedAngle);
	const endY = PIE_CENTER - PIE_RADIUS * Math.cos(occupiedAngle);
	const largeArc = occupiedAngle > Math.PI ? 1 : 0;

	const occupiedSlicePath = `M ${PIE_CENTER} ${PIE_CENTER} L ${PIE_CENTER} ${
		PIE_CENTER - PIE_RADIUS
	} A ${PIE_RADIUS} ${PIE_RADIUS} 0 ${largeArc} 1 ${endX} ${endY} Z`;

	const occupiedPct = Math.round(occupiedFraction * 100);
	const freePct = totalLocations > 0 ? 100 - occupiedPct : 0;

	// Occupancy history line chart calculations
	const historyPoints = history?.history_data ?? [];
	const plotW = CHART_W - CHART_PAD.left - CHART_PAD.right;
	const plotH = CHART_H - CHART_PAD.top - CHART_PAD.bottom;

	const yMax = Math.max(
		history?.total_locations ?? STORAGE_TOTAL,
		...historyPoints.map((p) =>
			Math.max(p.occupied_locations, p.free_locations),
		),
		1,
	);

	const xAt = (i: number) =>
		historyPoints.length > 1
			? CHART_PAD.left + (i * plotW) / (historyPoints.length - 1)
			: CHART_PAD.left + plotW / 2;

	const yAt = (value: number) =>
		CHART_PAD.top + plotH - (value / yMax) * plotH;

	const yTicks = [0, 1, 2, 3, 4].map((i) =>
		Math.round((yMax * i) / 4),
	);

	const labelStep = Math.max(1, Math.ceil(historyPoints.length / 7));
	const dotRadius = historyPoints.length > 20 ? 2 : 3.5;

	const linePoints = (
		key: "occupied_locations" | "free_locations",
	) =>
		historyPoints
			.map((p, i) => `${xAt(i)},${yAt(p[key])}`)
			.join(" ");

	// Pallet quantity bar width
	const palletFillPct =
		palletDetails && palletDetails.capacity > 0
			? Math.min(100, (palletDetails.quantity / palletDetails.capacity) * 100)
			: 0;

	return (
		<div className={styles["dash-shell"]}>
			<div className={styles["dash-main"]}>
				<header className={styles["topbar"]}>
					<div className={styles["topbar-left"]}>
						<div className={styles["menu-wrap"]} ref={menuRef}>
							<button
								type="button"
								className={
									menuOpen
										? `${styles["icon-btn"]} ${styles["icon-btn-open"]}`
										: styles["icon-btn"]
								}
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
					</div>
				</header>

				<section className={styles["stats"]}>
					<div className={`${styles["card"]} ${styles["period-card"]}`}>
						<label htmlFor="period">Time Period</label>
						<input
							type="date"
							id="period"
							value={selectedDate}
							onChange={(e) => setSelectedDate(e.target.value)}
						/>
						<button type="button" onClick={handleDateSubmit}>
							Submit
						</button>
					</div>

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
							<strong>{occupiedPct}%</strong>
							<span>Occupancy Percentage</span>
						</div>
					</div>

					<button
						type="button"
						className={`${styles["card"]} ${styles["load-card"]} ${styles["load-btn"]}`}
						onClick={handleLoadClick}
					>
						Load Pallet
					</button>
				</section>

				<section className={styles["grid"]}>
					<div className={`${styles["card"]} ${styles["usage"]}`}>
						<div className={styles["card-head"]}>
							<h2>Storage usage</h2>
						</div>

						<div className={styles["usage-body"]}>
							<div className={styles["pie-wrap"]}>
								<svg
									viewBox="0 0 260 260"
									preserveAspectRatio="xMidYMid meet"
									className={styles["pie"]}
									role="img"
									aria-label={`Occupied ${occupiedLocationsCount} of ${totalLocations} locations`}
								>
									<circle
										cx={PIE_CENTER}
										cy={PIE_CENTER}
										r={PIE_RADIUS}
										style={{ fill: pieColors.free }}
									/>

									{occupiedFraction >= 1 ? (
										<circle
											cx={PIE_CENTER}
											cy={PIE_CENTER}
											r={PIE_RADIUS}
											style={{ fill: pieColors.occupied }}
										/>
									) : occupiedFraction > 0 ? (
										<path
											d={occupiedSlicePath}
											style={{ fill: pieColors.occupied }}
										/>
									) : null}
								</svg>
							</div>

							<div className={styles["usage-foot"]}>
								<div>
									<span>
										<i className={`${styles["swatch"]} ${styles["swatch-free"]}`} /> Free
									</span>
									<strong>
										{summary
											? `Shelves ${freeLocationsCount} (${freePct}%)`
											: "Shelves --"}
									</strong>
								</div>

								<div>
									<span>
										<i className={`${styles["swatch"]} ${styles["swatch-occupied"]}`} /> Occupied
									</span>
									<strong>
										{summary
											? `Shelves ${occupiedLocationsCount} (${occupiedPct}%)`
											: "Shelves --"}
									</strong>
								</div>
							</div>
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["overview"]}`}>
						<div className={`${styles["card-head"]} ${styles["card-head-split"]}`}>
							<span className={styles["map-summary"]}>
								Free {freeCount} · Occupied {occupiedCount}
							</span>
							<h2>Data For: {formatDate(summary?.date)}</h2>
							<h2>Warehouse Map</h2>
						</div>

						<div className={styles["overview-body"]}>
							<div className={styles["map-grid"]} role="group" aria-label="Warehouse floor">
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
												: `${id}`;

											return (
												<button
													type="button"
													className={`${styles["map-cell"]} ${styles[`map-cell-${state}`]}`}
													key={id}
													title={tooltip}
													aria-label={`${id}: ${statusText}`}
													disabled={isTransfer}
													onClick={() => handleCellClick(id, location)}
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
								<li className={styles["shuttle-empty"]}>No shuttles found.</li>
							) : (
								shuttles.map((shuttle) => {
									const displayStatus =
										uiBusyShuttleId === shuttle.id ? "BUSY" : shuttle.status;

									return (
										<li key={shuttle.id}>
											<button
												type="button"
												className={styles["shuttle-btn"]}
												onClick={() => handleShuttleClick(shuttle)}
											>
												<div>
													<strong>{shuttle.shuttle_number}</strong>
													<span>{displayStatus}</span>
												</div>
												<div className={styles["shuttle-battery"]}>
													<strong>{shuttle.battery_percentage}%</strong>
													<span>Battery</span>
												</div>
											</button>
										</li>
									);
								})
							)}
						</ul>
					</div>

					<div className={`${styles["card"]} ${styles["inventory"]}`}>
						<div className={styles["card-head"]}>
							<h2>Occupancy History</h2>
						</div>

						<div className={styles["chart-body"]}>
							<div className={styles["chart-legend"]}>
								<span>
									<i
										className={`${styles["swatch"]} ${styles["swatch-line"]}`}
										style={{ background: OCCUPIED_COLOR }}
									/>{" "}
									Occupied
								</span>
								<span>
									<i
										className={`${styles["swatch"]} ${styles["swatch-line"]}`}
										style={{ background: FREE_COLOR }}
									/>{" "}
									Free
								</span>
							</div>

							{historyPoints.length === 0 ? (
								<p className={styles["chart-empty"]}>
									{historyLoading ? "Loading..." : "No history data."}
								</p>
							) : (
								<svg
									viewBox={`0 0 ${CHART_W} ${CHART_H}`}
									preserveAspectRatio="xMidYMid meet"
									className={styles["line-chart"]}
									role="img"
									aria-label={`Occupied and free locations over the last ${historyPoints.length} days`}
								>
									{yTicks.map((tick, i) => (
										<g key={i}>
											<line
												x1={CHART_PAD.left}
												x2={CHART_W - CHART_PAD.right}
												y1={yAt(tick)}
												y2={yAt(tick)}
												stroke="#2c2c2c"
											/>
											<text
												x={CHART_PAD.left - 6}
												y={yAt(tick)}
												textAnchor="end"
												dominantBaseline="middle"
												fontSize="10"
												fill="#8a8a8a"
											>
												{tick}
											</text>
										</g>
									))}

									<line
										x1={CHART_PAD.left}
										x2={CHART_PAD.left}
										y1={CHART_PAD.top}
										y2={CHART_PAD.top + plotH}
										stroke="#3a3a3a"
									/>
									<line
										x1={CHART_PAD.left}
										x2={CHART_W - CHART_PAD.right}
										y1={CHART_PAD.top + plotH}
										y2={CHART_PAD.top + plotH}
										stroke="#3a3a3a"
									/>

									{historyPoints.map((p, i) =>
										i % labelStep === 0 ? (
											<text
												key={p.date}
												x={xAt(i)}
												y={CHART_PAD.top + plotH + 18}
												textAnchor="middle"
												fontSize="10"
												fill="#8a8a8a"
											>
												{formatShortDate(p.date)}
											</text>
										) : null,
									)}

									<polyline
										points={linePoints("free_locations")}
										fill="none"
										stroke={FREE_COLOR}
										strokeWidth={2}
										strokeLinejoin="round"
										strokeLinecap="round"
									/>
									<polyline
										points={linePoints("occupied_locations")}
										fill="none"
										stroke={OCCUPIED_COLOR}
										strokeWidth={2}
										strokeLinejoin="round"
										strokeLinecap="round"
									/>

									{historyPoints.map((p, i) => (
										<g key={p.date}>
											<circle
												cx={xAt(i)}
												cy={yAt(p.free_locations)}
												r={dotRadius}
												fill={FREE_COLOR}
											>
												<title>
													{`${formatShortDate(p.date)}: ${p.free_locations} free`}
												</title>
											</circle>
											<circle
												cx={xAt(i)}
												cy={yAt(p.occupied_locations)}
												r={dotRadius}
												fill={OCCUPIED_COLOR}
											>
												<title>
													{`${formatShortDate(p.date)}: ${p.occupied_locations} occupied (${p.occupied_percentage}%)`}
												</title>
											</circle>
										</g>
									))}
								</svg>
							)}

							<div className={styles["cities-foot"]}>
								<div className={styles["foot-group"]}>
									<select
										aria-label="Number of days"
										value={historyDays}
										onChange={(e) => setHistoryDays(e.target.value)}
									>
										<option value="7">7 days</option>
										<option value="10">10 days</option>
										<option value="30">30 days</option>
										<option value="90">90 days</option>
									</select>
									<button
										type="button"
										disabled={historyLoading}
										onClick={() =>
											fetchHistory(historyDays, selectedDate)
										}
									>
										Show
									</button>
								</div>
							</div>
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["cities"]}`}>
						<div className={styles["card-head"]}>
							<h2>Pallet Information</h2>
							<div className={styles["overview-legend"]}>
								<span><i className={`${styles["swatch"]} ${styles["swatch-occupied"]}`} /> In storage</span>
								<span><i className={`${styles["swatch"]} ${styles["swatch-free"]}`} /> Free</span>
							</div>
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
											className={`${styles["pallet-button"]} ${
												inStorage
													? styles["pallet-button-stored"]
													: styles["pallet-button-free"]
											}`}
											onClick={() => handlePalletClick(pallet)}
											title={`${pallet.pallet_number} · ${inStorage ? "In storage" : "Free"}`}
											aria-label={`${pallet.pallet_number}: ${inStorage ? "In storage" : "Free"}`}
										>
											{pallet.pallet_number}
										</button>
									);
								})
							)}
						</div>
					</div>

					<div className={`${styles["card"]} ${styles["userinfo"]}`}>
						<div className={`${styles["card-head"]} ${styles["userinfo-head"]}`}>
							<button
								type="button"
								className={styles["add-user-btn"]}
								onClick={handleAddUserClick}
							>
								Add User
							</button>
							<h2>User Information</h2>
						</div>

						<div className={styles["userinfo-body"]}>
							{userListData.length === 0 ? (
								<p className={styles["userinfo-empty"]}>
									No users found.
								</p>
							) : (
								<ul className={styles["user-list"]}>
									{userListData.map((user) => (
										<li key={user.id}>
											<button
												type="button"
												className={styles["user-list-item"]}
												onClick={() => handleEditUserClick(user)}
											>
												<span className={styles["user-id"]}>
													{user.id}.
												</span>

												<span className={styles["user-name"]}>
													{user.first_name} {user.last_name}
												</span>
											</button>
										</li>
									))}
								</ul>
							)}
						</div>
					</div>
				</section>
			</div>

			{/* Cell / shuttle / pallet details modal */}
			{modalOpen && (
				<div className={styles["modal-backdrop"]} onMouseDown={closeModal}>
					<div
						className={styles["modal"]}
						role="dialog"
						aria-modal="true"
						aria-labelledby="cell-modal-title"
						onMouseDown={(e) => e.stopPropagation()}
					>
						<div className={styles["modal-head"]}>
							<h2 id="cell-modal-title">
								{modalType === "cell" && `Location ${selectedCode}`}
								{modalType === "shuttle" &&
									`Shuttle ${selectedShuttle?.shuttle_number ?? ""}`}
								{modalType === "pallet" && `Pallet ${selectedPalletNumber}`}
								{modalType === "load" && "Load Pallet"}
								{modalType === "add-user" && "Add User"}
							{modalType === "edit-user" && "Edit User"}
							</h2>
							<button
								ref={closeBtnRef}
								type="button"
								className={`${styles["icon-btn"]} ${styles["modal-close"]}`}
								aria-label="Close"
								onClick={closeModal}
								disabled={addUserInProgress}
							>
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<path d="M6 6l12 12M18 6L6 18" />
								</svg>
							</button>
						</div>

						<div className={styles["modal-body"]}>
							{modalType !== "shuttle" && cellLoading && (
								<p className={styles["modal-note"]}>Loading...</p>
							)}
							{modalType !== "shuttle" && cellError && (
								<p className={`${styles["modal-note"]} ${styles["modal-error"]}`}>
									{cellError}
								</p>
							)}

							{modalType === "cell" && cellDetails && (
								<>
									<p className={styles["modal-date"]}>
										{formatDate(cellDetails.date)}
									</p>

									<section className={styles["modal-section"]}>
										<h3>
											Location
											<span
												className={
													cellDetails.location.is_occupied
														? `${styles["modal-badge"]} ${styles["modal-badge-occupied"]}`
														: `${styles["modal-badge"]} ${styles["modal-badge-free"]}`
												}
											>
												{cellDetails.location.is_occupied
													? "Occupied"
													: "Free"}
											</span>
										</h3>
										<dl>
											<div><dt>ID</dt><dd>{cellDetails.location.id}</dd></div>
											<div><dt>Code</dt><dd>{cellDetails.location.code}</dd></div>
											<div><dt>Row</dt><dd>{cellDetails.location.row}</dd></div>
											<div><dt>Column</dt><dd>{cellDetails.location.column}</dd></div>
											<div><dt>Type</dt><dd>{cellDetails.location.location_type}</dd></div>
										</dl>
									</section>

									<section className={styles["modal-section"]}>
										<h3>Pallet</h3>
										{cellDetails.pallet ? (
											<dl>
												<div><dt>Pallet number</dt><dd>{cellDetails.pallet.pallet_number}</dd></div>
												<div><dt>Product</dt><dd>{cellDetails.pallet.product_name}</dd></div>
												<div><dt>Barcode</dt><dd>{cellDetails.pallet.barcode}</dd></div>
												<div><dt>Quantity</dt><dd>{cellDetails.pallet.quantity}</dd></div>
											</dl>
										) : (
											<p className={styles["modal-note"]}>
												No pallet in this location.
											</p>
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

										{cellDetails.location.is_occupied && (
											<div className={styles["modal-actions"]}>
												<button
													type="button"
													className={styles["modal-ok"]}
													onClick={handleUnload}
													disabled={unloadInProgress}
												>
													{unloadInProgress ? "Unloading ..." : "Unload"}
												</button>
											</div>
										)}
									</section>
								</>
							)}
							{/* Edit User modal */}
							{modalType === "edit-user" && selectedUser && (
								<form
									className={styles["load-form"]}
									onSubmit={(e) => {
										e.preventDefault();
										handleEditUserSubmit();
									}}
								>
									<div className={styles["load-field"]}>
										<label htmlFor="edit-user-id">ID</label>
										<input
											id="edit-user-id"
											type="text"
											value={selectedUser.id}
											readOnly
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="edit-user-first-name">First Name</label>
										<input
											id="edit-user-first-name"
											type="text"
											value={editUserFirstName}
											onChange={(e) => setEditUserFirstName(e.target.value)}
											required
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="edit-user-last-name">Last Name</label>
										<input
											id="edit-user-last-name"
											type="text"
											value={editUserLastName}
											onChange={(e) => setEditUserLastName(e.target.value)}
											required
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="edit-username">Username</label>
										<input
											id="edit-username"
											type="text"
											value={selectedUser.username}
											readOnly
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="edit-user-role">Role</label>
										<select
											id="edit-user-role"
											value={editUserRole}
											onChange={(e) => setEditUserRole(e.target.value)}
											required
										>
											
											<option value="AUDITOR">Auditor</option>
											<option value="TECHNICIAN">Technician</option>
										</select>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="edit-user-password">Update Password</label>
										<input
											id="edit-user-password"
											type="password"
											value={editUserPassword}
											onChange={(e) => setEditUserPassword(e.target.value)}
											placeholder="Leave empty to keep current password"
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="edit-user-active">Active</label>
										<select
											id="edit-user-active"
											value={editUserActive}
											onChange={(e) => setEditUserActive(e.target.value)}
										>
											<option value="Yes">Yes</option>
											<option value="No">No</option>
										</select>
									</div>

									<div className={styles["modal-actions"]}>
									<button
										type="button"
										className={styles["modal-ok"]}
										onClick={closeModal}
										disabled={editUserInProgress}
									>
										Cancel
									</button>

									<button
										disabled={editUserInProgress}
										type="submit"
										className={styles["modal-ok"]}
									>
										{editUserInProgress ? "Upadting" : "Submit"}
									</button>
								</div>
							</form>
						)}
							{/* Add User modal */}
							{modalType === "add-user" && (
								<form
									className={styles["load-form"]}
									onSubmit={(e) => {
										e.preventDefault();
										handleAddUserSubmit();
									}}
								>
									<div className={styles["load-field"]}>
										<label htmlFor="new-user-first-name">First Name</label>
										<input
											id="new-user-first-name"
											type="text"
											value={newUserFirstName}
											onChange={(e) => setNewUserFirstName(e.target.value)}
											placeholder="Enter first name"
											required
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="new-user-last-name">Last Name</label>
										<input
											id="new-user-last-name"
											type="text"
											value={newUserLastName}
											onChange={(e) => setNewUserLastName(e.target.value)}
											placeholder="Enter last name"
											required
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="new-username">Username</label>
										<input
											id="new-username"
											type="text"
											value={newUsername}
											onChange={(e) => setNewUsername(e.target.value)}
											placeholder="Enter username"
											required
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="new-password">Password</label>
										<input
											id="new-password"
											type="password"
											value={newPassword}
											onChange={(e) => setNewPassword(e.target.value)}
											placeholder="Enter Password"
											required
										/>
									</div>

									<div className={styles["load-field"]}>
										<label htmlFor="new-user-role">Role</label>
										<select
											id="new-user-role"
											value={newUserRole}
											onChange={(e) => setNewUserRole(e.target.value)}
											required
										>
											<option value="AUDITOR">Select Role</option>
											<option value="AUDITOR">Auditor</option>
											<option value="TECHNICIAN">Technician</option>
										</select>
									</div>

									<div className={styles["modal-actions"]}>
										<button
											type="button"
											className={styles["modal-ok"]}
											onClick={closeModal}
											disabled={addUserInProgress}
										>
											Cancel
										</button>

										<button
											type="submit"
											className={styles["modal-ok"]}
											disabled={addUserInProgress}
										>
											{addUserInProgress ? "Adding User..." : "Add User"}
										</button>
									</div>
								</form>
							)}

							{/* Load modal */}
							{modalType === "load" && (
								<>
									{cellLoading && (
										<p className={styles["modal-note"]}>
											Loading available pallets, products and locations...
										</p>
									)}

									{cellError && (
										<p className={`${styles["modal-note"]} ${styles["modal-error"]}`}>
											{cellError}
										</p>
									)}

									{!cellLoading && !cellError && (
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
														{loadInProgress && (
															<span className={styles["progress-spinner"]} />
														)}
														{loadMessage}
													</p>
												</div>
											)}

											<div className={styles["modal-actions"]}>
												<button
													type="button"
													className={styles["modal-ok"]}
													onClick={closeModal}
													disabled={loadInProgress}
												>
													Cancel
												</button>

												<button
													type="submit"
													className={styles["modal-ok"]}
													disabled={loadInProgress}
												>
													{loadInProgress ? "Loading..." : "Load"}
												</button>
											</div>
										</form>
									)}
								</>
							)}

							{modalType === "pallet" && palletDetails && (
								<>
									<p className={styles["modal-date"]}>
										{formatDate(palletDetails.date)}
									</p>

									<section className={styles["modal-section"]}>
										<h3>
											Pallet
											<span
												className={
													palletDetails.is_occupied
														? `${styles["modal-badge"]} ${styles["modal-badge-occupied"]}`
														: `${styles["modal-badge"]} ${styles["modal-badge-free"]}`
												}
											>
												{palletDetails.is_occupied
													? "In storage"
													: "Free"}
											</span>
										</h3>
										<dl>
											<div><dt>ID</dt><dd>{palletDetails.id}</dd></div>
											<div><dt>Pallet number</dt><dd>{palletDetails.pallet_number}</dd></div>
											<div><dt>Product</dt><dd>{palletDetails.product_name}</dd></div>
											<div><dt>Barcode</dt><dd>{palletDetails.barcode}</dd></div>
											<div>
												<dt>Quantity</dt>
												<dd>
													{palletDetails.quantity} / {palletDetails.capacity}
												</dd>
											</div>
										</dl>

										<div
											className={styles["battery"]}
											role="img"
											aria-label={`Quantity ${palletDetails.quantity} of ${palletDetails.capacity}`}
										>
											<div
												className={styles["battery-fill"]}
												style={{ width: `${palletFillPct}%` }}
											/>
										</div>
									</section>

									<section className={styles["modal-section"]}>
										<h3>Location</h3>
										{palletDetails.location ? (
											<dl>
												<div><dt>ID</dt><dd>{palletDetails.location.id}</dd></div>
												<div><dt>Code</dt><dd>{palletDetails.location.code}</dd></div>
												<div><dt>Row</dt><dd>{palletDetails.location.row}</dd></div>
												<div><dt>Column</dt><dd>{palletDetails.location.column}</dd></div>
											</dl>
										) : (
											<p className={styles["modal-note"]}>
												This pallet is not in any location on this date.
											</p>
										)}
									</section>
								</>
							)}

							{modalType === "shuttle" && selectedShuttle && (
								<section className={styles["modal-section"]}>
									<h3>
										Shuttle
										<span className={`${styles["modal-badge"]} ${styles["modal-badge-neutral"]}`}>
											{selectedShuttle.status}
										</span>
									</h3>
									<dl>
										<div><dt>ID</dt><dd>{selectedShuttle.id}</dd></div>
										<div><dt>Shuttle number</dt><dd>{selectedShuttle.shuttle_number}</dd></div>
										<div><dt>Battery</dt><dd>{selectedShuttle.battery_percentage}%</dd></div>
										<div><dt>Last updated</dt><dd>{formatDateTime(selectedShuttle.updated_at)}</dd></div>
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
													Math.max(0, selectedShuttle.battery_percentage),
												)}%`,
											}}
										/>
									</div>
								</section>
							)}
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

export default Admin;
