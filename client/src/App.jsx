
import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const initialForm = {
  property: "",
  title: "",
  description: "",
  category: "Plumbing",
  priority: "Medium",
};

function App() {
  const [token, setToken] = useState(
    localStorage.getItem("rentease_token") || ""
  );

  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("rentease_user") || "null")
  );

  const [mode, setMode] = useState("login");
  const [activePage, setActivePage] = useState("dashboard");

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [form, setForm] = useState(initialForm);
  const [requests, setRequests] = useState([]);
  const [properties, setProperties] = useState([]);
  const [filter, setFilter] = useState("All");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // Load dashboard data
  const loadDashboard = useCallback(async () => {
    if (!token) return;

    try {
      const [requestResponse, propertyResponse] =
        await Promise.all([
          fetch(`${API}/api/maintenance`, {
            headers: authHeaders,
          }),
          fetch(`${API}/api/properties`, {
            headers: authHeaders,
          }),
        ]);

      const requestData = await requestResponse.json();
      const propertyData = await propertyResponse.json();

      if (!requestResponse.ok) {
        throw new Error(requestData.message);
      }

      if (!propertyResponse.ok) {
        throw new Error(propertyData.message);
      }

      setRequests(requestData.requests || []);
      setProperties(propertyData.properties || []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load dashboard");
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadDashboard();
    }
  }, [token, loadDashboard]);

  // Socket.IO live updates
  useEffect(() => {
    if (!token) return;

    const socket = io(API, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socket.on("maintenance:created", (request) => {
      setRequests((prev) => {
        if (prev.some((item) => item._id === request._id)) {
          return prev;
        }

        return [request, ...prev];
      });
    });

    socket.on("maintenance:updated", (request) => {
      setRequests((prev) =>
        prev.map((item) =>
          item._id === request._id ? request : item
        )
      );
    });

    socket.on("connect_error", (err) => {
      setError(`Live connection: ${err.message}`);
    });

    return () => socket.disconnect();
  }, [token]);

  // Login and Registration
  const handleAuth = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const endpoint =
        mode === "login" ? "login" : "register";

      const response = await fetch(
        `${API}/api/auth/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(authForm),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      localStorage.setItem("rentease_token", data.token);
      localStorage.setItem(
        "rentease_user",
        JSON.stringify(data.user)
      );

      setToken(data.token);
      setUser(data.user);
      setActivePage("dashboard");
      setMessage(data.message);
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem("rentease_token");
    localStorage.removeItem("rentease_user");

    setToken("");
    setUser(null);
    setRequests([]);
    setProperties([]);
    setActivePage("dashboard");
    setMessage("");
    setError("");
  };

  // Create maintenance request
  const createRequest = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/maintenance`,
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify(form),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      setMessage(
        "Maintenance request submitted successfully!"
      );

      setForm(initialForm);

      await loadDashboard();
    } catch (err) {
      setError(err.message || "Request creation failed");
    } finally {
      setLoading(false);
    }
  };

  // Update maintenance status
  const updateRequest = async (id, updates) => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/maintenance/${id}`,
        {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify(updates),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      setRequests((prev) =>
        prev.map((item) =>
          item._id === id ? data.request : item
        )
      );

      setMessage(
        "Maintenance request updated successfully!"
      );
    } catch (err) {
      setError(err.message || "Update failed");
    }
  };

  // Copy property ID
  const copyPropertyId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      setMessage("Property ID copied!");
      setError("");
    } catch {
      setError("Unable to copy Property ID");
    }
  };

  // Filter requests
  const visibleRequests = requests.filter(
    (item) =>
      filter === "All" || item.status === filter
  );

  // Statistics
  const counts = {
    total: requests.length,

    pending: requests.filter(
      (r) => r.status === "Pending"
    ).length,

    progress: requests.filter(
      (r) => r.status === "In Progress"
    ).length,

    resolved: requests.filter(
      (r) => r.status === "Resolved"
    ).length,
  };

  // Authentication screen
  if (!token) {
    return (
      <main className="auth-page">
        <section className="auth-hero">
          <div className="brand">
            <span>R</span> RentEase
          </div>

          <h1>
            Better living.
            <br />
            Smarter management.
          </h1>

          <p>
            Manage properties and maintenance requests
            from one simple platform.
          </p>

          <div className="hero-stats">
            <div>
              <strong>24/7</strong>
              <span>Property support</span>
            </div>

            <div>
              <strong>Live</strong>
              <span>Request updates</span>
            </div>
          </div>
        </section>

        <section className="auth-panel">
          <div className="auth-card">
            <h2>
              {mode === "login"
                ? "Welcome back!"
                : "Create account"}
            </h2>

            <p className="muted">
              {mode === "login"
                ? "Sign in to continue to RentEase."
                : "Join RentEase to manage your property needs."}
            </p>

            {error && (
              <div className="alert error">{error}</div>
            )}

            {message && (
              <div className="alert success">
                {message}
              </div>
            )}

            <form onSubmit={handleAuth}>
              {mode === "register" && (
                <label>
                  Full name

                  <input
                    required
                    value={authForm.name}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        name: e.target.value,
                      })
                    }
                    placeholder="Your name"
                  />
                </label>
              )}

              <label>
                Email address

                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      email: e.target.value,
                    })
                  }
                  placeholder="you@example.com"
                />
              </label>

              <label>
                Password

                <input
                  type="password"
                  required
                  minLength={6}
                  value={authForm.password}
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      password: e.target.value,
                    })
                  }
                  placeholder="Enter password"
                />
              </label>

              <button
                className="primary-btn full"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign in"
                    : "Create account"}
              </button>
            </form>

            <p className="switch-auth">
              {mode === "login"
                ? "Don't have an account?"
                : "Already registered?"}

              <button
                onClick={() => {
                  setMode(
                    mode === "login"
                      ? "register"
                      : "login"
                  );

                  setError("");
                  setMessage("");
                }}
              >
                {mode === "login"
                  ? "Create account"
                  : "Sign in"}
              </button>
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="dashboard">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <span>R</span> RentEase
        </div>

        <div className="sidebar-label">
          WORKSPACE
        </div>

        <button
          type="button"
          className={`nav-item ${
            activePage === "dashboard" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("dashboard");
            setError("");
            setMessage("");
            loadDashboard();
          }}
        >
          ▦ &nbsp; Dashboard
        </button>

        <button
          type="button"
          className={`nav-item ${
            activePage === "maintenance" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("maintenance");
            setError("");
            setMessage("");
            loadDashboard();
          }}
        >
          🔧 &nbsp; Maintenance
        </button>

        <div className="sidebar-bottom">
          <div className="avatar">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>

          <div className="user-info">
            <strong>{user?.name}</strong>
            <small>{user?.role}</small>
          </div>

          <button
            className="logout-btn"
            onClick={logout}
          >
            ↪
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">

        <header className="topbar">
          <div>
            <h1>
              {activePage === "dashboard"
                ? "Dashboard"
                : "Maintenance"}
            </h1>

            <p>
              Welcome back, {user?.name}!
            </p>
          </div>

          <div className="live-indicator">
            <span />
            Live updates enabled
          </div>
        </header>

        {error && (
          <div className="alert error">{error}</div>
        )}

        {message && (
          <div className="alert success">
            {message}
          </div>
        )}

        {/* Dashboard Page */}
        {activePage === "dashboard" && (
          <>
            <section className="stats-grid">
              <StatCard
                title="Total Requests"
                value={counts.total}
                icon="▤"
              />

              <StatCard
                title="Pending"
                value={counts.pending}
                icon="◷"
              />

              <StatCard
                title="In Progress"
                value={counts.progress}
                icon="⚙"
              />

              <StatCard
                title="Resolved"
                value={counts.resolved}
                icon="✓"
              />
            </section>

            {/* Tenant Form */}
            {user?.role === "Tenant" && (
              <section className="panel">
                <div className="section-heading">
                  <div>
                    <h2>
                      Submit Maintenance Request
                    </h2>

                    <p>
                      Tell us what needs attention.
                    </p>
                  </div>
                </div>

                <form
                  className="request-form"
                  onSubmit={createRequest}
                >
                  <label>
                    Property ID

                    <input
                      required
                      value={form.property}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          property: e.target.value,
                        })
                      }
                      placeholder="Enter your property ID"
                    />

                    <small>
                      Ask your property owner for the
                      registered Property ID.
                    </small>
                  </label>

                  <label>
                    Issue title

                    <input
                      required
                      value={form.title}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          title: e.target.value,
                        })
                      }
                      placeholder="e.g. Water leakage"
                    />
                  </label>

                  <label>
                    Category

                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          category: e.target.value,
                        })
                      }
                    >
                      {[
                        "Plumbing",
                        "Electrical",
                        "Cleaning",
                        "Carpentry",
                        "Appliance",
                        "Other",
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Priority

                    <select
                      value={form.priority}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          priority: e.target.value,
                        })
                      }
                    >
                      {[
                        "Low",
                        "Medium",
                        "High",
                        "Urgent",
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>

                  <label className="wide">
                    Description

                    <textarea
                      required
                      rows="3"
                      value={form.description}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          description: e.target.value,
                        })
                      }
                      placeholder="Describe the issue..."
                    />
                  </label>

                  <div className="wide">
                    <button
                      className="primary-btn"
                      disabled={loading}
                    >
                      {loading
                        ? "Submitting..."
                        : "+ Submit Request"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Owner Properties */}
            {["Owner", "Admin"].includes(user?.role) && (
              <section className="panel">
                <h2>Your Properties</h2>

                <div className="property-grid">
                  {properties.map((property) => (
                    <div
                      className="property-card"
                      key={property._id}
                    >
                      <span>⌂</span>

                      <strong>{property.title}</strong>

                      <small>
                        {property.city}, {property.address}
                      </small>

                      <small>
                        {property.totalUnits} units ·{" "}
                        {property.propertyType}
                      </small>

                      <button
                        className="copy-id"
                        onClick={() =>
                          copyPropertyId(property._id)
                        }
                      >
                        Copy Property ID
                      </button>
                    </div>
                  ))}

                  {properties.length === 0 && (
                    <p className="muted">
                      No properties found.
                    </p>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {/* Maintenance Page */}
        {activePage === "maintenance" && (
          <>
            <section className="stats-grid">
              <StatCard
                title="Total Requests"
                value={counts.total}
                icon="▤"
              />

              <StatCard
                title="Pending"
                value={counts.pending}
                icon="◷"
              />

              <StatCard
                title="In Progress"
                value={counts.progress}
                icon="⚙"
              />

              <StatCard
                title="Resolved"
                value={counts.resolved}
                icon="✓"
              />
            </section>

            <section className="panel">
              <div className="section-heading requests-heading">
                <div>
                  <h2>Maintenance Requests</h2>

                  <p>
                    Track and manage your maintenance activity.
                  </p>
                </div>

                <select
                  value={filter}
                  onChange={(e) =>
                    setFilter(e.target.value)
                  }
                >
                  {[
                    "All",
                    "Pending",
                    "In Progress",
                    "Resolved",
                    "Rejected",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ISSUE</th>
                      <th>PROPERTY</th>
                      <th>PRIORITY</th>
                      <th>STATUS</th>
                      <th>ASSIGNED STAFF</th>

                      {[
                        "Owner",
                        "Admin",
                        "Staff",
                      ].includes(user?.role) && (
                        <th>ACTION</th>
                      )}
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRequests.map((request) => (
                      <tr key={request._id}>
                        <td>
                          <strong>{request.title}</strong>

                          <small>
                            {request.category} ·{" "}
                            {request.tenant?.name || "Tenant"}
                          </small>
                        </td>

                        <td>
                          {request.property?.title || "Property"}
                        </td>

                        <td>
                          <span
                            className={`priority ${request.priority?.toLowerCase()}`}
                          >
                            {request.priority}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`status ${request.status?.toLowerCase().replace(" ", "-")}`}
                          >
                            {request.status}
                          </span>
                        </td>

                        <td>
                          {request.assignedTo?.name || "Unassigned"}
                        </td>

                        {[
                          "Owner",
                          "Admin",
                          "Staff",
                        ].includes(user?.role) && (
                          <td>
                            <select
                              value={request.status}
                              onChange={(e) =>
                                updateRequest(
                                  request._id,
                                  { status: e.target.value }
                                )
                              }
                            >
                              {[
                                "Pending",
                                "In Progress",
                                "Resolved",
                                "Rejected",
                              ].map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          </td>
                        )}
                      </tr>
                    ))}

                    {visibleRequests.length === 0 && (
                      <tr>
                        <td
                          colSpan={
                            ["Owner", "Admin", "Staff"].includes(
                              user?.role
                            )
                              ? 6
                              : 5
                          }
                          className="empty"
                        >
                          No maintenance requests found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <button
                className="refresh-btn"
                onClick={loadDashboard}
              >
                ↻ Refresh requests
              </button>
            </section>
          </>
        )}

      </main>
    </div>
  );
}

function StatCard({ title, value, icon }) {
  return (
    <article className="stat-card">
      <div className="stat-icon">{icon}</div>
      <p>{title}</p>
      <strong>{value}</strong>
    </article>
  );
}

export default App;
