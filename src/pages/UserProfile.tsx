import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSession } from "../services/auth";
import { PROFILE_URL } from "../services/api";
import styles from "./UserProfile.module.css";

type Profile = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  password_changed_by_admin: boolean;
};

function getRolePath(role: string) {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "AUDITOR":
      return "/auditor";
    case "TECHNICIAN":
      return "/technician";
    default:
      return "/";
  }
}

function UserProfile() {
  const navigate = useNavigate();
  const token = getSession()?.access;
  const role = getSession()?.user.role;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");


  useEffect(() => {
      const role = getSession()?.user.role ?? "User";
      document.title = `${role} - Profile`;
  }, []);
  useEffect(() => {
    if (!token) {
      navigate("/", { replace: true });
      return;
    }

    const controller = new AbortController();

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(PROFILE_URL, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            data?.detail || "Unable to load your profile."
          );
        }

        setProfile(data as Profile);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading your profile."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchProfile();

    return () => controller.abort();
  }, [token, navigate]);

  const handleHome = () => {
    navigate(getRolePath(role ?? ""));
  };

  return (
    <main className={styles["profile-shell"]}>
      <section className={styles["profile-container"]}>
        <header className={styles["profile-header"]}>
          <div>
            <p className={styles["eyebrow"]}>Account</p>
            <h1>My Profile</h1>
            <p className={styles["subtitle"]}>
              View your account information and status.
            </p>
          </div>

          <button
            type="button"
            className={styles["home-btn"]}
            onClick={handleHome}
          >
            Home
          </button>
        </header>

        {loading && (
          <div className={styles["message"]}>
            Loading profile...
          </div>
        )}

        {!loading && error && (
          <div className={styles["error-message"]} role="alert">
            {error}
          </div>
        )}

        {!loading && profile && (
          <section className={styles["profile-card"]}>
            <div className={styles["profile-card-header"]}>
              <div className={styles["avatar"]}>
                {profile.first_name?.charAt(0).toUpperCase() ||
                  profile.username.charAt(0).toUpperCase()}
              </div>

              <div>
                <h2>
                  {`${profile.first_name} ${profile.last_name}`.trim() ||
                    profile.username}
                </h2>
                <span className={styles["role"]}>{profile.role}</span>
              </div>
            </div>

            <div className={styles["profile-details"]}>
              <div className={styles["detail-row"]}>
                <span>User ID</span>
                <strong>{profile.id}</strong>
              </div>

              <div className={styles["detail-row"]}>
                <span>Username</span>
                <strong>{profile.username}</strong>
              </div>

              <div className={styles["detail-row"]}>
                <span>First Name</span>
                <strong>{profile.first_name || "—"}</strong>
              </div>

              <div className={styles["detail-row"]}>
                <span>Last Name</span>
                <strong>{profile.last_name || "—"}</strong>
              </div>

              <div className={styles["detail-row"]}>
                <span>Role</span>
                <strong>{profile.role}</strong>
              </div>

              <div className={styles["detail-row"]}>
                <span>Account Status</span>
                <strong
                  className={
                    profile.is_active
                      ? styles["status-active"]
                      : styles["status-inactive"]
                  }
                >
                  {profile.is_active ? "Active" : "Inactive"}
                </strong>
              </div>

              <div className={styles["detail-row"]}>
                <span>Password Changed by Admin</span>
                <strong>
                  {profile.password_changed_by_admin ? "Yes" : "No"}
                </strong>
              </div>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

export default UserProfile;