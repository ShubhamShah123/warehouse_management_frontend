
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LOGIN_URL, PASSWORD_CHANGE_ACKNOWLEDGE_URL } from "../services/api";
import { saveSession } from "../services/auth";
import styles from "./Login.module.css";

function Login() {
	const navigate = useNavigate();

	const [form, setForm] = useState({
		username: "",
		password: "",
		remember: true,
	});
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);

	const [showPasswordChangedModal, setShowPasswordChangedModal] = useState(false);

	const [pendingAccessToken, setPendingAccessToken] = useState("");

	const [acknowledgmentError, setAcknowledgmentError] = useState("");
	const [isAcknowledging, setIsAcknowledging] = useState(false);

	const [pendingRole, setPendingRole] = useState("");

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const { name, value, type, checked } = e.target;
		setForm({ ...form, [name]: type === "checkbox" ? checked : value });
	};

	const navigateToDashboard = (role: string) => {
		switch (role) {
			case "ADMIN":
				navigate("/admin", { replace: true });
				break;

			case "AUDITOR":
				navigate("/auditor", { replace: true });
				break;

			case "TECHNICIAN":
				navigate("/technician", { replace: true });
				break;

			default:
				setError("Invalid user role. Contact the administrator.");
		}
	};

	const handleLogin = async () => {
		if (!form.username || !form.password) {
			setError("Enter your username and password.");
			return;
		}

		setError("");
		setIsLoading(true);

		try {
			const response = await fetch(LOGIN_URL, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					username: form.username,
					password: form.password,
				}),
			});

			const data = await response.json();
			console.log(data);

			if (!response.ok) {
				setError(data.message || data.detail || "Login failed.");
				return;
			}

			saveSession(
				{ access: data.access, refresh: data.refresh, user: data.user },
				form.remember,
			);

			if (data.user.password_changed_by_admin) {
				setPendingRole(data.user.role);
				setPendingAccessToken(data.access);
				setShowPasswordChangedModal(true);
				return;
			}
			navigateToDashboard(data.user.role)
			
		} catch {
			setError("Could not reach the server. Try again.");
		} finally {
			setIsLoading(false);
		}
	};


	const handlePasswordChangeAcknowledgment = async () => {
		setIsAcknowledging(true);
		setAcknowledgmentError("");

		try {
			const response = await fetch(PASSWORD_CHANGE_ACKNOWLEDGE_URL, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${pendingAccessToken}`,
				},
			});

			if (!response.ok) {
				const data = await response.json();
				setAcknowledgmentError(data.detail || data.message || "Could not acknowledge password change. Please try again.");
				return;
			}

			setShowPasswordChangedModal(false);
			navigateToDashboard(pendingRole);
		}
		catch (error) {
			console.log("Acknowledgment failed:", error);
			setAcknowledgmentError("Could not reach the server. Please try again.");
		}
		finally {
			setIsAcknowledging(false);
		}
	};


	return (
		<div className={styles["login-container"]}>
			<div className={styles["login-card"]}>
				<h1>Warehouse Management</h1>
				<p>Portal</p>

				<form
					onSubmit={(e) => {
						e.preventDefault();
						handleLogin();
					}}
				>
					<div className={styles["form-group"]}>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M2 5h20v14H2V5zm2.2 1.5L12 12.4l7.8-5.9H4.2zM4 8.4V17h16V8.4l-8 6-8-6z" />
						</svg>
						<input
							type="text"
							id="username"
							name="username"
							placeholder="Username"
							aria-label="Username"
							autoComplete="username"
							value={form.username}
							onChange={handleChange}
						/>
					</div>

					<div className={styles["form-group"]}>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12 1.5a5 5 0 0 0-5 5V10H5.5A1.5 1.5 0 0 0 4 11.5v10A1.5 1.5 0 0 0 5.5 23h13a1.5 1.5 0 0 0 1.5-1.5v-10a1.5 1.5 0 0 0-1.5-1.5H17V6.5a5 5 0 0 0-5-5zm-3 5a3 3 0 0 1 6 0V10H9V6.5zm3 6.5a2 2 0 0 1 1 3.7V19h-2v-2.3A2 2 0 0 1 12 13z" />
						</svg>
						<input
							type="password"
							id="password"
							name="password"
							placeholder="Password"
							aria-label="Password"
							autoComplete="current-password"
							value={form.password}
							onChange={handleChange}
						/>
					</div>

					<div className={styles["form-options"]}>
						<label className={styles["remember"]}>
							<input
								type="checkbox"
								name="remember"
								checked={form.remember}
								onChange={handleChange}
							/>
							Remember me
						</label>
						<a href="#" className={styles["forgot-link"]}>
							Forgot Password?
						</a>
					</div>

					<button type="submit" disabled={isLoading}>
						{isLoading ? "Logging in..." : "Login"}
					</button>

					{error && <p className={styles["login-error"]}>{error}</p>}
				</form>
			</div>
			{/* modal for password changed */}
			{showPasswordChangedModal && (
				<div className={styles["password-modal-backdrop"]}>
					<div
						className={styles["password-modal"]}
						role="alertdialog"
						aria-modal="true"
						aria-labelledby="password-modal-title"
					>
						<h2 id="password-modal-title">Password Changed</h2>

						<p>
							Your password has been changed by the administrator.
							Please contact the administrator if you did not expect this change.
						</p>

						{acknowledgmentError && (
							<p className={styles["login-error"]}>
								{acknowledgmentError}
							</p>
						)}

						<button
							type="button"
							onClick={handlePasswordChangeAcknowledgment}
							disabled={isAcknowledging}
						>
							{isAcknowledging ? "Please wait..." : "Okay"}
						</button>
					</div>
				</div>
			)}
		</div>
	);
}

export default Login;
