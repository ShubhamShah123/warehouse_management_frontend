import { useNavigate } from "react-router-dom";
import { clearSession, getSession } from "../services/auth";
import "./Admin.css";

function Admin() {
  const navigate = useNavigate();
  const user = getSession()?.user;

  const handleLogout = () => {
    clearSession();
    navigate("/", { replace: true });
  };

  return (
    <div className="home-container">
      <h1>
        Welcome Admin, {user?.first_name} {user?.last_name}
      </h1>
      <p>{user?.role}</p>
      <button type="button" onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
}

export default Admin;