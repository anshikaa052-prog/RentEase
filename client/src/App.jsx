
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

const initialAmenity = {
  property: "",
  name: "",
  description: "",
  category: "Gym",
  capacity: 10,
  openingTime: "06:00",
  closingTime: "22:00",
  availableDays: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ],
  maxBookingDurationHours: 2,
};

const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const initialBooking = {
  amenity: "",
  bookingDate: "",
  startTime: "10:00",
  endTime: "11:00",
  guests: 1,
  notes: "",
};

const amenityCategories = [
  "Gym",
  "Swimming Pool",
  "Clubhouse",
  "Sports Court",
  "Garden",
  "Other",
];

function getToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .split("T")[0];
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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
  const [amenityForm, setAmenityForm] = useState(initialAmenity);
  const [editingAmenityId, setEditingAmenityId] = useState("");
  const [bookingForm, setBookingForm] = useState(initialBooking);

  const [requests, setRequests] = useState([]);
  const [properties, setProperties] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // Load maintenance dashboard
  const loadDashboard = useCallback(async () => {
    if (!token) return;

    try {
      const [requestResponse, propertyResponse] = await Promise.all([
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
        throw new Error(requestData.message || "Unable to load requests");
      }

      if (!propertyResponse.ok) {
        throw new Error(propertyData.message || "Unable to load properties");
      }

      setRequests(requestData.requests || []);
      setProperties(propertyData.properties || []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load dashboard");
    }
  }, [token]);

  // Load amenities and bookings
  const loadBookingData = useCallback(async () => {
    if (!token) return;

    try {
      const [amenityResponse, bookingResponse] = await Promise.all([
        fetch(`${API}/api/amenities`, {
          headers: authHeaders,
        }),
        fetch(`${API}/api/bookings`, {
          headers: authHeaders,
        }),
      ]);

      const amenityData = await amenityResponse.json();
      const bookingData = await bookingResponse.json();

      if (!amenityResponse.ok) {
        throw new Error(amenityData.message || "Unable to load amenities");
      }

      if (!bookingResponse.ok) {
        throw new Error(bookingData.message || "Unable to load bookings");
      }

      setAmenities(amenityData.amenities || []);
      setBookings(bookingData.bookings || []);

      setError("");
    } catch (err) {
      setError(err.message || "Unable to load booking information");
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadDashboard();
      loadBookingData();
    }
  }, [token, loadDashboard, loadBookingData]);

  // Socket.IO live maintenance updates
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

  // Login and registration
  const handleAuth = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const endpoint = mode === "login" ? "login" : "register";

      const response = await fetch(`${API}/api/auth/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(authForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed");
      }

      localStorage.setItem("rentease_token", data.token);
      localStorage.setItem("rentease_user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setActivePage("dashboard");
      setMessage(data.message || "Login successful");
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
    setAmenities([]);
    setBookings([]);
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
      const response = await fetch(`${API}/api/maintenance`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Request creation failed");
      }

      setMessage("Maintenance request submitted successfully!");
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
      const response = await fetch(`${API}/api/maintenance/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(updates),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Update failed");
      }

      setRequests((prev) =>
        prev.map((item) =>
          item._id === id ? data.request : item
        )
      );

      setMessage("Maintenance request updated successfully!");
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

  // Create or update amenity
  const createAmenity = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const isEditing = Boolean(editingAmenityId);

      const response = await fetch(
        isEditing
          ? `${API}/api/amenities/${editingAmenityId}`
          : `${API}/api/amenities`,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: authHeaders,
          body: JSON.stringify({
            ...amenityForm,
            capacity: Number(amenityForm.capacity),
            maxBookingDurationHours: Number(
              amenityForm.maxBookingDurationHours
            ),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create amenity");
      }

      setMessage(
        data.message ||
          (isEditing
            ? "Amenity updated successfully!"
            : "Amenity created successfully!")
      );

      setAmenityForm(initialAmenity);
      setEditingAmenityId("");

      await loadBookingData();
    } catch (err) {
      setError(err.message || "Amenity creation failed");
    } finally {
      setLoading(false);
    }
  };
    // Edit amenity
  const editAmenity = (amenity) => {
    setAmenityForm({
      property: amenity.property?._id || amenity.property || "",
      name: amenity.name || "",
      description: amenity.description || "",
      category: amenity.category || "Other",
      capacity: amenity.capacity || 1,
      openingTime: amenity.openingTime || "06:00",
      closingTime: amenity.closingTime || "22:00",
      availableDays: amenity.availableDays || weekdays,
      maxBookingDurationHours: amenity.maxBookingDurationHours || 2,
    });

    setEditingAmenityId(amenity._id);
    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Reset amenity form
  const resetAmenityForm = () => {
    setAmenityForm(initialAmenity);
    setEditingAmenityId("");
    setError("");
    setMessage("");
  };

  // Deactivate amenity
  const deactivateAmenity = async (id) => {
    const confirmed = window.confirm(
      "Deactivate this amenity? It will no longer appear for new bookings."
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/amenities/${id}/deactivate`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to deactivate amenity");
      }

      if (editingAmenityId === id) {
        resetAmenityForm();
      }

      setMessage(data.message || "Amenity deactivated successfully!");
      await loadBookingData();
    } catch (err) {
      setError(err.message || "Amenity deactivation failed");
    }
  };

  // Select amenity for booking
  const selectAmenity = (amenity) => {
    setBookingForm({
      ...initialBooking,
      amenity: amenity._id,
      bookingDate: getToday(),
    });

    setActivePage("book-amenity");
    setError("");
    setMessage("");
  };

  // Create booking
  const createBooking = async (e) => {
    e.preventDefault();

    setBookingLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API}/api/bookings`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          ...bookingForm,
          guests: Number(bookingForm.guests),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Booking failed");
      }

      setMessage(data.message || "Amenity booked successfully!");
      setBookingForm(initialBooking);

      await loadBookingData();
      setActivePage("my-bookings");
    } catch (err) {
      setError(err.message || "Unable to create booking");
    } finally {
      setBookingLoading(false);
    }
  };

  // Cancel booking
  const cancelBooking = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/bookings/${id}/cancel`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to cancel booking");
      }

      setMessage(data.message || "Booking cancelled successfully!");
      await loadBookingData();
    } catch (err) {
      setError(err.message || "Booking cancellation failed");
    }
  };

  // Check-In and Check-Out
  const updateBookingStatus = async (id, action) => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/bookings/${id}/${action}`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `Unable to ${action} booking`);
      }

      setMessage(data.message || "Booking status updated successfully!");
      await loadBookingData();
    } catch (err) {
      setError(err.message || "Booking status update failed");
    }
  };

  // Filters and statistics
  const visibleRequests = requests.filter(
    (item) => filter === "All" || item.status === filter
  );

  const counts = {
    total: requests.length,
    pending: requests.filter((r) => r.status === "Pending").length,
    progress: requests.filter((r) => r.status === "In Progress").length,
    resolved: requests.filter((r) => r.status === "Resolved").length,
  };

  const selectedAmenity = amenities.find(
    (item) => item._id === bookingForm.amenity
  );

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
            Manage properties, maintenance requests and community
            amenities from one simple platform.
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
              {mode === "login" ? "Welcome back!" : "Create account"}
            </h2>

            <p className="muted">
              {mode === "login"
                ? "Sign in to continue to RentEase."
                : "Join RentEase to manage your property needs."}
            </p>

            {error && <div className="alert error">{error}</div>}
            {message && <div className="alert success">{message}</div>}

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

              <button className="primary-btn full" disabled={loading}>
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
                  setMode(mode === "login" ? "register" : "login");
                  setError("");
                  setMessage("");
                }}
              >
                {mode === "login" ? "Create account" : "Sign in"}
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

        <div className="sidebar-label">WORKSPACE</div>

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

        <button
          type="button"
          className={`nav-item ${
            activePage === "amenities" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("amenities");
            setError("");
            setMessage("");
            loadBookingData();
          }}
        >
          🏢 &nbsp; Amenities
        </button>

        <button
          type="button"
          className={`nav-item ${
            activePage === "book-amenity" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("book-amenity");
            setError("");
            setMessage("");
            loadBookingData();
          }}
        >
          📅 &nbsp; Book Amenity
        </button>

        <button
          type="button"
          className={`nav-item ${
            activePage === "my-bookings" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("my-bookings");
            setError("");
            setMessage("");
            loadBookingData();
          }}
        >
          📋 &nbsp; My Bookings
        </button>

        <div className="sidebar-bottom">
          <div className="avatar">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>

          <div className="user-info">
            <strong>{user?.name}</strong>
            <small>{user?.role}</small>
          </div>

          <button className="logout-btn" onClick={logout}>
  ↪ <span>Logout</span>
</button>
        </div>
      </aside>

      {/* Main content */}
      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>
              {activePage === "dashboard"
                ? "Dashboard"
                : activePage === "maintenance"
                  ? "Maintenance"
                  : activePage === "amenities"
                    ? "Community Amenities"
                    : activePage === "book-amenity"
                      ? "Book an Amenity"
                      : "My Bookings"}
            </h1>

            <p>Welcome back, {user?.name}!</p>
          </div>

          <div className="live-indicator">
            <span />
            Live updates enabled
          </div>
        </header>

        {error && <div className="alert error">{error}</div>}
        {message && <div className="alert success">{message}</div>}

        {/* Dashboard */}
        {activePage === "dashboard" && (
          <>
            <section className="stats-grid">
              <StatCard title="Total Requests" value={counts.total} icon="▤" />
              <StatCard title="Pending" value={counts.pending} icon="◷" />
              <StatCard title="In Progress" value={counts.progress} icon="⚙" />
              <StatCard title="Resolved" value={counts.resolved} icon="✓" />
            </section>

            {user?.role === "Tenant" && (
              <section className="panel">
                <div className="section-heading">
                  <div>
                    <h2>Submit Maintenance Request</h2>
                    <p>Tell us what needs attention.</p>
                  </div>
                </div>

                <form className="request-form" onSubmit={createRequest}>
                  <label>
                    Property ID
                    <input
                      required
                      value={form.property}
                      onChange={(e) =>
                        setForm({ ...form, property: e.target.value })
                      }
                      placeholder="Enter your property ID"
                    />
                    <small>
                      Ask your property owner for the registered Property ID.
                    </small>
                  </label>

                  <label>
                    Issue title
                    <input
                      required
                      value={form.title}
                      onChange={(e) =>
                        setForm({ ...form, title: e.target.value })
                      }
                      placeholder="e.g. Water leakage"
                    />
                  </label>

                  <label>
                    Category
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                    >
                      {[
                        "Plumbing",
                        "Electrical",
                        "Cleaning",
                        "Carpentry",
                        "Appliance",
                        "Other",
                      ].map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Priority
                    <select
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: e.target.value })
                      }
                    >
                      {["Low", "Medium", "High", "Urgent"].map((value) => (
                        <option key={value}>{value}</option>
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
                        setForm({ ...form, description: e.target.value })
                      }
                      placeholder="Describe the issue..."
                    />
                  </label>

                  <div className="wide">
                    <button className="primary-btn" disabled={loading}>
                      {loading ? "Submitting..." : "+ Submit Request"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {["Owner", "Admin"].includes(user?.role) && (
              <section className="panel">
                <h2>Your Properties</h2>

                <div className="property-grid">
                  {properties.map((property) => (
                    <div className="property-card" key={property._id}>
                      <span>⌂</span>
                      <strong>{property.title}</strong>
                      <small>
                        {property.city}, {property.address}
                      </small>
                      <small>
                        {property.totalUnits} units · {property.propertyType}
                      </small>

                      <button
                        className="copy-id"
                        onClick={() => copyPropertyId(property._id)}
                      >
                        Copy Property ID
                      </button>
                    </div>
                  ))}

                  {properties.length === 0 && (
                    <p className="muted">No properties found.</p>
                  )}
                </div>
              </section>
            )}

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Quick Access</h2>
                  <p>Manage your community facilities and bookings.</p>
                </div>
              </div>

              <div className="quick-links">
                <button
                  className="quick-link"
                  onClick={() => setActivePage("amenities")}
                >
                  <span>🏢</span>
                  <strong>Explore Amenities</strong>
                  <small>View available facilities</small>
                </button>

                <button
                  className="quick-link"
                  onClick={() => setActivePage("my-bookings")}
                >
                  <span>📅</span>
                  <strong>My Bookings</strong>
                  <small>Manage your reservations</small>
                </button>
              </div>
            </section>
          </>
        )}

        {/* Maintenance */}
        {activePage === "maintenance" && (
          <>
            <section className="stats-grid">
              <StatCard title="Total Requests" value={counts.total} icon="▤" />
              <StatCard title="Pending" value={counts.pending} icon="◷" />
              <StatCard title="In Progress" value={counts.progress} icon="⚙" />
              <StatCard title="Resolved" value={counts.resolved} icon="✓" />
            </section>

            <section className="panel">
              <div className="section-heading requests-heading">
                <div>
                  <h2>Maintenance Requests</h2>
                  <p>Track and manage your maintenance activity.</p>
                </div>

                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {[
                    "All",
                    "Pending",
                    "In Progress",
                    "Resolved",
                    "Rejected",
                  ].map((value) => (
                    <option key={value}>{value}</option>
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
                      {["Owner", "Admin", "Staff"].includes(user?.role) && (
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

                        <td>{request.property?.title || "Property"}</td>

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

                        <td>{request.assignedTo?.name || "Unassigned"}</td>

                        {["Owner", "Admin", "Staff"].includes(user?.role) && (
                          <td>
                            <select
                              value={request.status}
                              onChange={(e) =>
                                updateRequest(request._id, {
                                  status: e.target.value,
                                })
                              }
                            >
                              {[
                                "Pending",
                                "In Progress",
                                "Resolved",
                                "Rejected",
                              ].map((value) => (
                                <option key={value}>{value}</option>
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
                            ["Owner", "Admin", "Staff"].includes(user?.role)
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

              <button className="refresh-btn" onClick={loadDashboard}>
                ↻ Refresh requests
              </button>
            </section>
          </>
        )}
                {/* Amenities */}
        {activePage === "amenities" && (
          <>
            {["Owner", "Admin"].includes(user?.role) && (
              <section className="panel">
                <div className="section-heading">
                  <div>
                    <h2>
                      {editingAmenityId
                        ? "Edit Community Amenity"
                        : "Add Community Amenity"}
                    </h2>
                    <p>
                      Configure facility details and booking rules.
                    </p>
                  </div>
                </div>

                <form className="request-form" onSubmit={createAmenity}>
                  <label>
                    Property
                    <select
                      required
                      value={amenityForm.property}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          property: e.target.value,
                        })
                      }
                    >
                      <option value="">Select property</option>
                      {properties.map((property) => (
                        <option key={property._id} value={property._id}>
                          {property.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Amenity name
                    <input
                      required
                      value={amenityForm.name}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          name: e.target.value,
                        })
                      }
                      placeholder="Community Gym"
                    />
                  </label>

                  <label>
                    Category
                    <select
                      value={amenityForm.category}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          category: e.target.value,
                        })
                      }
                    >
                      {amenityCategories.map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Maximum capacity
                    <input
                      type="number"
                      min="1"
                      required
                      value={amenityForm.capacity}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          capacity: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Opening time
                    <input
                      type="time"
                      required
                      value={amenityForm.openingTime}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          openingTime: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Closing time
                    <input
                      type="time"
                      required
                      value={amenityForm.closingTime}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          closingTime: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Maximum booking duration (hours)
                    <input
                      type="number"
                      min="1"
                      max="24"
                      required
                      value={amenityForm.maxBookingDurationHours}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          maxBookingDurationHours: e.target.value,
                        })
                      }
                    />
                  </label>

                  <fieldset className="wide">
                    <legend>Available days</legend>

                    <div className="amenity-days">
                      {weekdays.map((day) => (
                        <label className="day-option" key={day}>
                          <input
                            type="checkbox"
                            checked={amenityForm.availableDays.includes(day)}
                            onChange={(e) => {
                              const availableDays = e.target.checked
                                ? [...amenityForm.availableDays, day]
                                : amenityForm.availableDays.filter(
                                    (item) => item !== day
                                  );

                              setAmenityForm({
                                ...amenityForm,
                                availableDays,
                              });
                            }}
                          />
                          {day}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <label className="wide">
                    Description
                    <textarea
                      rows="3"
                      value={amenityForm.description}
                      onChange={(e) =>
                        setAmenityForm({
                          ...amenityForm,
                          description: e.target.value,
                        })
                      }
                      placeholder="Describe this facility..."
                    />
                  </label>

                  <div className="wide booking-actions">
                    <button className="primary-btn" disabled={loading}>
                      {loading
                        ? "Saving..."
                        : editingAmenityId
                          ? "Save Changes"
                          : "+ Add Amenity"}
                    </button>

                    {editingAmenityId && (
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={resetAmenityForm}
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}

            <section className="amenity-grid">
              {amenities.map((amenity) => (
                <article className="amenity-card" key={amenity._id}>
                  <div className="amenity-icon">🏢</div>

                  <div className="amenity-heading">
                    <h3>{amenity.name}</h3>
                    <span>{amenity.category}</span>
                  </div>

                  <p>{amenity.description || "Community facility"}</p>

                  <div className="amenity-details">
                    <span>👥 Capacity: {amenity.capacity}</span>

                    <span>
                      🏠 {amenity.property?.title || "Property facility"}
                    </span>

                    <span>
                      🕒 {amenity.openingTime || "06:00"} -{" "}
                      {amenity.closingTime || "22:00"}
                    </span>

                    <span>
                      ⏱️ Max duration:{" "}
                      {amenity.maxBookingDurationHours || 2} hours
                    </span>

                    <span>
                      📅 {(amenity.availableDays || weekdays).join(", ")}
                    </span>
                  </div>

                  <button
                    className="primary-btn full"
                    onClick={() => selectAmenity(amenity)}
                  >
                    Book This Amenity
                  </button>

                  {["Owner", "Admin"].includes(user?.role) && (
                    <div className="amenity-management-actions">
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => editAmenity(amenity)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="cancel-btn"
                        onClick={() => deactivateAmenity(amenity._id)}
                      >
                        Deactivate
                      </button>
                    </div>
                  )}
                </article>
              ))}

              {amenities.length === 0 && (
                <div className="empty-state">
                  No active amenities available.
                </div>
              )}
            </section>
          </>
        )}

        {/* Book Amenity */}
        {activePage === "book-amenity" && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Book a Community Amenity</h2>
                <p>Select your preferred facility and time slot.</p>
              </div>
            </div>

            <form className="request-form" onSubmit={createBooking}>
              <label className="wide">
                Select amenity
                <select
                  required
                  value={bookingForm.amenity}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      amenity: e.target.value,
                    })
                  }
                >
                  <option value="">Choose amenity</option>

                  {amenities.map((amenity) => (
                    <option key={amenity._id} value={amenity._id}>
                      {amenity.name} - {amenity.category}
                    </option>
                  ))}
                </select>
              </label>

              {selectedAmenity && (
                <div className="selected-amenity wide">
                  <strong>{selectedAmenity.name}</strong>

                  <span>
                    Maximum capacity: {selectedAmenity.capacity} guests
                  </span>

                  <span>
                    Hours: {selectedAmenity.openingTime || "06:00"} -{" "}
                    {selectedAmenity.closingTime || "22:00"}
                  </span>

                  <span>
                    Maximum duration:{" "}
                    {selectedAmenity.maxBookingDurationHours || 2} hours
                  </span>

                  <span>
                    Available:{" "}
                    {(selectedAmenity.availableDays || weekdays).join(", ")}
                  </span>
                </div>
              )}

              <label>
                Booking date
                <input
                  type="date"
                  required
                  min={getToday()}
                  value={bookingForm.bookingDate}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      bookingDate: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Start time
                <input
                  type="time"
                  required
                  value={bookingForm.startTime}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      startTime: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                End time
                <input
                  type="time"
                  required
                  value={bookingForm.endTime}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      endTime: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Number of guests
                <input
                  type="number"
                  min="1"
                  required
                  value={bookingForm.guests}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      guests: e.target.value,
                    })
                  }
                />
              </label>

              <label className="wide">
                Additional notes
                <textarea
                  rows="3"
                  value={bookingForm.notes}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      notes: e.target.value,
                    })
                  }
                  placeholder="Any special requirements..."
                />
              </label>

              <div className="wide">
                <button
                  className="primary-btn"
                  disabled={bookingLoading || amenities.length === 0}
                >
                  {bookingLoading ? "Booking..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* My Bookings */}
        {activePage === "my-bookings" && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>My Bookings</h2>
                <p>View and manage your amenity reservations.</p>
              </div>

              <button
                className="refresh-btn"
                onClick={loadBookingData}
              >
                ↻ Refresh
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>AMENITY</th>
                    <th>PROPERTY</th>
                    <th>DATE</th>
                    <th>TIME</th>
                    <th>GUESTS</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>
                  {bookings.map((booking) => (
                    <tr key={booking._id}>
                      <td>
                        <strong>{booking.amenity?.name || "Amenity"}</strong>
                        <small>{booking.amenity?.category}</small>
                      </td>

                      <td>{booking.property?.title || "Property"}</td>

                      <td>{formatDate(booking.bookingDate)}</td>

                      <td>
                        {booking.startTime} - {booking.endTime}
                      </td>

                      <td>{booking.guests}</td>

                      <td>
                        <span
                          className={`status ${booking.status?.toLowerCase()}`}
                        >
                          {booking.status}
                        </span>
                      </td>

                      <td>
                        {["Owner", "Admin"].includes(user?.role) &&
                          booking.status === "Confirmed" && (
                            <button
                              className="primary-btn"
                              onClick={() =>
                                updateBookingStatus(
                                  booking._id,
                                  "check-in"
                                )
                              }
                            >
                              Check In
                            </button>
                          )}

                        {["Owner", "Admin"].includes(user?.role) &&
                          booking.status === "CheckedIn" && (
                            <button
                              className="primary-btn"
                              onClick={() =>
                                updateBookingStatus(
                                  booking._id,
                                  "check-out"
                                )
                              }
                            >
                              Check Out
                            </button>
                          )}

                        {![
                          "Cancelled",
                          "CheckedIn",
                          "Completed",
                        ].includes(booking.status) && (
                          <button
                            className="cancel-btn"
                            onClick={() => cancelBooking(booking._id)}
                          >
                            Cancel
                          </button>
                        )}

                        {booking.status === "Cancelled" && (
                          <span className="muted">Cancelled</span>
                        )}

                        {booking.status === "Completed" && (
                          <span className="muted">Completed</span>
                        )}
                      </td>
                    </tr>
                  ))}

                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan="7" className="empty">
                        No bookings found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <footer className="footer">
          RentEase · Property Maintenance & Amenity Management
        </footer>
      </main>
    </div>
  );
}

// Statistics card
function StatCard({ title, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div>
        <span>{title}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

export default App;