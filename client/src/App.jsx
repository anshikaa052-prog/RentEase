import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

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
  if (!date) return "â€”";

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
  const [analytics, setAnalytics] = useState(null);
  const [notifications, setNotifications] = useState([]);
const [unreadCount, setUnreadCount] = useState(0);
const [notificationOpen, setNotificationOpen] = useState(false);
const [notificationLoading, setNotificationLoading] = useState(false);

  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
  // Load Notifications
const loadNotifications = useCallback(async () => {
  if (!token) return;

  try {
    setNotificationLoading(true);

    const response = await fetch(`${API}/api/notifications`, {
      headers: authHeaders,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load notifications");
    }

    setNotifications(data.notifications || []);
    setUnreadCount(data.unreadCount || 0);
  } catch (err) {
    console.error("Notification loading failed:", err.message);
  } finally {
    setNotificationLoading(false);
  }
}, [token]);

  // Load maintenance dashboard and analytics
  const loadDashboard = useCallback(async () => {
    if (!token) return;

    try {
      const [
        requestResponse,
        propertyResponse,
        analyticsResponse,
      ] = await Promise.all([
        fetch(`${API}/api/maintenance`, { headers: authHeaders }),
        fetch(`${API}/api/properties`, { headers: authHeaders }),
        fetch(`${API}/api/analytics`, { headers: authHeaders }),
      ]);

      const requestData = await requestResponse.json();
      const propertyData = await propertyResponse.json();
      const analyticsData = await analyticsResponse.json();

      if (!requestResponse.ok) {
        throw new Error(requestData.message || "Unable to load requests");
      }
      if (!propertyResponse.ok) {
        throw new Error(propertyData.message || "Unable to load properties");
      }
      if (!analyticsResponse.ok) {
        throw new Error(analyticsData.message || "Unable to load analytics");
      }

      setRequests(requestData.requests || []);
      setProperties(propertyData.properties || []);
      setAnalytics(analyticsData.analytics || null);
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
    loadNotifications();
  }
}, [token, loadDashboard, loadBookingData, loadNotifications]);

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
    // Real-time notification updates
socket.on("notification:new", (notification) => {
  setNotifications((prev) => {
    if (prev.some((item) => item._id === notification._id)) {
      return prev;
    }

    return [notification, ...prev].slice(0, 50);
  });

  setUnreadCount((prev) => prev + 1);
});

    socket.on("connect_error", (err) => {
      setError(`Live connection: ${err.message}`);
    });

    return () => socket.disconnect();
  }, [token]);

  // Mark Single Notification as Read
const markNotificationRead = async (id) => {
  try {
    const response = await fetch(
      `${API}/api/notifications/${id}/read`,
      {
        method: "PATCH",
        headers: authHeaders,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to mark notification as read");
    }

    setNotifications((prev) =>
      prev.map((item) =>
        item._id === id ? data.notification : item
      )
    );

    setUnreadCount((prev) =>
      Math.max(
        0,
        prev - (notifications.find((item) => item._id === id)?.isRead ? 0 : 1)
      )
    );
  } catch (err) {
    setError(err.message);
  }
};

// Mark All Notifications as Read
const markAllNotificationsRead = async () => {
  try {
    const response = await fetch(
      `${API}/api/notifications/read-all`,
      {
        method: "PATCH",
        headers: authHeaders,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to mark all as read");
    }

    setNotifications((prev) =>
      prev.map((item) => ({ ...item, isRead: true }))
    );

    setUnreadCount(0);
  } catch (err) {
    setError(err.message);
  }
};

// Delete Notification
const deleteNotification = async (id) => {
  try {
    const notification = notifications.find((item) => item._id === id);

    const response = await fetch(
      `${API}/api/notifications/${id}`,
      {
        method: "DELETE",
        headers: authHeaders,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to delete notification");
    }

    setNotifications((prev) =>
      prev.filter((item) => item._id !== id)
    );

    if (notification && !notification.isRead) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
  } catch (err) {
    setError(err.message);
  }
};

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
    setAnalytics(null);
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
        throw new Error(data.message || "Unable to create request");
      }

      setMessage("Maintenance request created successfully!");
      setForm(initialForm);

      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to create request");
    } finally {
      setLoading(false);
    }
  };

  // Update maintenance request status
const updateRequest = async (requestId, status) => {
  setError("");
  setMessage("");

  try {
    const response = await fetch(
      `${API}/api/maintenance/${requestId}`,
      {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ status }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update request");
    }

    setMessage("Request status updated successfully!");

    await loadDashboard();
  } catch (err) {
    setError(err.message || "Unable to update request");
  }
};

  // Create or update amenity
  const saveAmenity = async (e) => {
    e.preventDefault();

    setBookingLoading(true);
    setError("");
    setMessage("");

    try {
      const isEditing = Boolean(editingAmenityId);

      const url = isEditing
        ? `${API}/api/amenities/${editingAmenityId}`
        : `${API}/api/amenities`;

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: authHeaders,
        body: JSON.stringify(amenityForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save amenity");
      }

      setMessage(
        isEditing
          ? "Amenity updated successfully!"
          : "Amenity created successfully!"
      );

      setAmenityForm(initialAmenity);
      setEditingAmenityId("");
      await loadBookingData();
    } catch (err) {
      setError(err.message || "Unable to save amenity");
    } finally {
      setBookingLoading(false);
    }
  };

  // Edit amenity
  const editAmenity = (amenity) => {
    setEditingAmenityId(amenity._id);

    setAmenityForm({
      property: amenity.property?._id || amenity.property || "",
      name: amenity.name || "",
      description: amenity.description || "",
      category: amenity.category || "Gym",
      capacity: amenity.capacity || 10,
      openingTime: amenity.openingTime || "06:00",
      closingTime: amenity.closingTime || "22:00",
      availableDays: amenity.availableDays || weekdays,
      maxBookingDurationHours:
        amenity.maxBookingDurationHours || 2,
    });

    setActivePage("amenities");
    setMessage("");
    setError("");
  };

  // Cancel amenity editing
  const cancelAmenityEdit = () => {
    setEditingAmenityId("");
    setAmenityForm(initialAmenity);
  };

  // Deactivate amenity
  const deactivateAmenity = async (amenityId) => {
    const confirmed = window.confirm(
      "Are you sure you want to deactivate this amenity?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/amenities/${amenityId}/deactivate`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to deactivate amenity");
      }

      setMessage("Amenity deactivated successfully!");
      await loadBookingData();
    } catch (err) {
      setError(err.message || "Unable to deactivate amenity");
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
    setMessage("");
    setError("");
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
        body: JSON.stringify(bookingForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create booking");
      }

      setMessage("Amenity booked successfully!");
      setBookingForm(initialBooking);

      await loadBookingData();
      await loadDashboard();
      setActivePage("my-bookings");
    } catch (err) {
      setError(err.message || "Unable to create booking");
    } finally {
      setBookingLoading(false);
    }
  };

  // Cancel booking
  const cancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/bookings/${bookingId}/cancel`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to cancel booking");
      }

      setMessage("Booking cancelled successfully!");

      await loadBookingData();
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to cancel booking");
    }
  };

  // Check in booking
  const checkInBooking = async (bookingId) => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/bookings/${bookingId}/check-in`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to check in");
      }

      setMessage("Booking checked in successfully!");

      await loadBookingData();
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to check in");
    }
  };

  // Check out booking
  const checkOutBooking = async (bookingId) => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/bookings/${bookingId}/check-out`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to check out");
      }

      setMessage("Booking completed successfully!");

      await loadBookingData();
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to check out");
    }
  };

  // Filter maintenance requests
  const filteredRequests =
    filter === "All"
      ? requests
      : requests.filter((request) => request.status === filter);

  // Role checks
  const isAdmin = user?.role === "Admin";
  const isOwner = user?.role === "Owner";
  const isTenant = user?.role === "Tenant";
  const isStaff = user?.role === "Staff";

  const canManageAmenities = isAdmin || isOwner;
  const canManageBookings = isAdmin || isOwner;

  const selectedAmenity = amenities.find(
    (amenity) => amenity._id === bookingForm.amenity
  );

  const maintenanceColors = [
    "#F59E0B",
    "#2563EB",
    "#16A34A",
    "#DC2626",
  ];

  const bookingColors = [
    "#F59E0B",
    "#2563EB",
    "#8B5CF6",
    "#16A34A",
    "#DC2626",
  ];

  const priorityColors = [
    "#16A34A",
    "#F59E0B",
    "#F97316",
    "#DC2626",
  ];
    return (
    <>
      {!token ? (
        <div className="auth-container">
          <div className="auth-card">
            <div className="auth-brand">
              <h1>RentEase</h1>
              <p>Property Management Made Easy</p>
            </div>

            <div className="auth-tabs">
              <button
                className={mode === "login" ? "active" : ""}
                onClick={() => setMode("login")}
              >
                Login
              </button>

              <button
                className={mode === "register" ? "active" : ""}
                onClick={() => setMode("register")}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleAuth}>
              {mode === "register" && (
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    value={authForm.name}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        name: e.target.value,
                      })
                    }
                    placeholder="Enter your name"
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={authForm.email}
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      email: e.target.value,
                    })
                  }
                  placeholder="Enter your email"
                  required
                />
              </div>

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  value={authForm.password}
                  onChange={(e) =>
                    setAuthForm({
                      ...authForm,
                      password: e.target.value,
                    })
                  }
                  placeholder="Enter your password"
                  required
                />
              </div>

              <button
                type="submit"
                className="primary-btn full-width"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                  ? "Login"
                  : "Create Account"}
              </button>
            </form>

            {error && <div className="alert error">{error}</div>}
            {message && <div className="alert success">{message}</div>}
          </div>
        </div>
      ) : (
        <div className="app-layout">
          <aside className="sidebar">
            <div className="sidebar-brand">
              <h2>RentEase</h2>
              <span>Property Management</span>
            </div>

            <div className="sidebar-user">
              <div className="user-avatar">
                {user?.name?.charAt(0)?.toUpperCase() || "U"}
              </div>

              <div>
                <strong>{user?.name || "User"}</strong>
                <span>{user?.role || "Tenant"}</span>
              </div>
            </div>

            <nav className="sidebar-nav">
              <button
                className={activePage === "dashboard" ? "active" : ""}
                onClick={() => setActivePage("dashboard")}
              >
                <span>▦</span> Dashboard
              </button>

              <button
                className={activePage === "maintenance" ? "active" : ""}
                onClick={() => setActivePage("maintenance")}
              >
                <span>🔧</span> Maintenance
              </button>

              <button
                className={activePage === "amenities" ? "active" : ""}
                onClick={() => setActivePage("amenities")}
              >
                <span>🏢</span> Amenities
              </button>

              <button
                className={activePage === "book-amenity" ? "active" : ""}
                onClick={() => setActivePage("book-amenity")}
              >
                <span>📅</span> Book Amenity
              </button>

              <button
                className={activePage === "my-bookings" ? "active" : ""}
                onClick={() => setActivePage("my-bookings")}
              >
                <span>📋</span> My Bookings
              </button>
            </nav>

            <button className="logout-btn" onClick={logout}>
              ↪ Logout
            </button>
          </aside>

          <main className="main-content">
            <header className="topbar">
              <div>
                <h1>
                  {activePage === "dashboard"
                    ? "Dashboard"
                    : activePage === "maintenance"
                    ? "Maintenance Requests"
                    : activePage === "amenities"
                    ? "Amenities"
                    : activePage === "book-amenity"
                    ? "Book Amenity"
                    : "My Bookings"}
                </h1>

                <p>Welcome back, {user?.name || "User"}!</p>
              </div>

              <div className="topbar-actions">
  <div className="notification-wrapper">
    <button
      type="button"
      className="notification-bell"
      onClick={() => setNotificationOpen((prev) => !prev)}
      aria-label="Notifications"
    >
      <span>🔔</span>

      {unreadCount > 0 && (
        <span className="notification-badge">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>

    {notificationOpen && (
      <div className="notification-dropdown">
        <div className="notification-header">
          <div>
            <h3>Notifications</h3>
            <p>{unreadCount} unread</p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              className="mark-all-btn"
              onClick={markAllNotificationsRead}
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="notification-list">
          {notificationLoading ? (
            <p className="notification-empty">
              Loading notifications...
            </p>
          ) : notifications.length === 0 ? (
            <p className="notification-empty">
              No notifications yet.
            </p>
          ) : (
            notifications.map((notification) => (
              <div
                key={notification._id}
                className={`notification-item ${
                  notification.isRead ? "read" : "unread"
                }`}
              >
                <div
                  className="notification-content"
                  onClick={() => {
                    if (!notification.isRead) {
                      markNotificationRead(notification._id);
                    }
                  }}
                >
                  <div className="notification-item-heading">
                    <strong>{notification.title}</strong>

                    {!notification.isRead && (
                      <span className="unread-dot"></span>
                    )}
                  </div>

                  <p>{notification.message}</p>

                  <small>
                    {new Date(notification.createdAt).toLocaleString()}
                  </small>
                </div>

                <button
                  type="button"
                  className="notification-delete"
                  title="Delete notification"
                  onClick={() => deleteNotification(notification._id)}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    )}
  </div>

  <div className="topbar-role">
    {user?.role}
  </div>
</div>
            </header>

            {error && (
              <div className="alert error">
                {error}
                <button onClick={() => setError("")}>×</button>
              </div>
            )}

            {message && (
              <div className="alert success">
                {message}
                <button onClick={() => setMessage("")}>×</button>
              </div>
            )}

            {activePage === "dashboard" && (
              <section className="dashboard-section">
                <div className="section-heading">
                  <div>
                    <h2>Overview</h2>
                    <p>Property activity and performance summary</p>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={() => {
                      loadDashboard();
                      loadBookingData();
                    }}
                  >
                    ↻ Refresh
                  </button>
                </div>

                <div className="stats-grid">
                  <div className="stat-card">
                    <span>Total Requests</span>
                    <h2>{analytics?.summary?.totalRequests ?? requests.length}</h2>
                  </div>

                  <div className="stat-card pending">
                    <span>Pending</span>
                    <h2>{analytics?.summary?.pendingRequests ?? 0}</h2>
                  </div>

                  <div className="stat-card progress">
                    <span>In Progress</span>
                    <h2>{analytics?.summary?.inProgressRequests ?? 0}</h2>
                  </div>

                  <div className="stat-card resolved">
                    <span>Resolved</span>
                    <h2>{analytics?.summary?.resolvedRequests ?? 0}</h2>
                  </div>

                  <div className="stat-card rejected">
                    <span>Rejected</span>
                    <h2>{analytics?.summary?.rejectedRequests ?? 0}</h2>
                  </div>

                  <div className="stat-card">
                    <span>Total Properties</span>
                    <h2>{analytics?.summary?.totalProperties ?? 0}</h2>
                  </div>

                  <div className="stat-card">
                    <span>Total Amenities</span>
                    <h2>{analytics?.summary?.totalAmenities ?? 0}</h2>
                  </div>

                  <div className="stat-card">
                    <span>Total Bookings</span>
                    <h2>{analytics?.summary?.totalBookings ?? 0}</h2>
                  </div>

                  {isAdmin && (
                    <div className="stat-card">
                      <span>Total Users</span>
                      <h2>{analytics?.summary?.totalUsers ?? 0}</h2>
                    </div>
                  )}
                </div>

                <div className="analytics-grid">
                  <div className="chart-panel">
                    <h2>Maintenance Status</h2>

                    <div className="chart-wrap">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics?.maintenanceByStatus || []}
                            dataKey="count"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={85}
                            label
                          >
                            {(analytics?.maintenanceByStatus || []).map(
                              (entry, index) => (
                                <Cell
                                  key={entry.name}
                                  fill={
                                    maintenanceColors[
                                      index % maintenanceColors.length
                                    ]
                                  }
                                />
                              )
                            )}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="chart-panel">
                    <h2>Maintenance Priority</h2>

                    <div className="chart-wrap">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analytics?.maintenanceByPriority || []}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            name="Requests"
                            fill="#2563EB"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="chart-panel">
                    <h2>Booking Status</h2>

                    <div className="chart-wrap">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analytics?.bookingsByStatus || []}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            name="Bookings"
                            fill="#16A34A"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
                                <div className="activity-grid">
                  {/* Recent Maintenance Requests */}
                  <div className="activity-panel">
                    <h2>Recent Maintenance Requests</h2>

                    {analytics?.recentRequests?.length > 0 ? (
                      analytics.recentRequests.map((item) => (
                        <div className="activity-item" key={item._id}>
                          <div className="activity-info">
                            <h3>
                              {item.title ||
                                item.description ||
                                "Maintenance Request"}
                            </h3>

                            <p>
                              Property: {item.property?.title || "N/A"}
                            </p>

                            <p>
                              Tenant: {item.tenant?.name || "N/A"}
                            </p>
                          </div>

                          <div className="activity-meta">
                            <span
                              className={`status-badge ${(item.status || "")
                                .toLowerCase()
                                .replace(/\s+/g, "-")}`}
                            >
                              {item.status || "N/A"}
                            </span>

                            <small>
                              {item.createdAt
                                ? new Date(
                                    item.createdAt
                                  ).toLocaleDateString()
                                : ""}
                            </small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="activity-empty">
                        No recent maintenance requests.
                      </p>
                    )}
                  </div>

                  {/* Recent Bookings */}
                  <div className="activity-panel">
                    <h2>Recent Bookings</h2>

                    {analytics?.recentBookings?.length > 0 ? (
                      analytics.recentBookings.map((item) => (
                        <div className="activity-item" key={item._id}>
                          <div className="activity-info">
                            <h3>
                              {item.amenity?.name || "Amenity Booking"}
                            </h3>

                            <p>
                              Property: {item.property?.title || "N/A"}
                            </p>

                            <p>
                              Booked By: {item.bookedBy?.name || "N/A"}
                            </p>
                          </div>

                          <div className="activity-meta">
                            <span
                              className={`status-badge ${(item.status || "")
                                .toLowerCase()
                                .replace(/\s+/g, "-")}`}
                            >
                              {item.status || "N/A"}
                            </span>

                            <small>
                              {item.createdAt
                                ? new Date(
                                    item.createdAt
                                  ).toLocaleDateString()
                                : ""}
                            </small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="activity-empty">
                        No recent bookings.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}
                        {activePage === "maintenance" && (
              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <h2>Maintenance Requests</h2>
                    <p>Manage and track maintenance activities</p>
                  </div>
                </div>

                {isTenant && (
                  <div className="form-panel">
                    <h3>Create Maintenance Request</h3>

                    <form onSubmit={createRequest}>
                      <div className="form-grid">
                        <div className="form-group">
                          <label>Property</label>
                          <select
                            value={form.property}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                property: e.target.value,
                              })
                            }
                            required
                          >
                            <option value="">Select Property</option>
                            {properties.map((property) => (
                              <option
                                key={property._id}
                                value={property._id}
                              >
                                {property.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label>Title</label>
                          <input
                            value={form.title}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                title: e.target.value,
                              })
                            }
                            placeholder="Enter request title"
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Category</label>
                          <select
                            value={form.category}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                category: e.target.value,
                              })
                            }
                          >
                            <option>Plumbing</option>
                            <option>Electrical</option>
                            <option>Cleaning</option>
                            <option>Security</option>
                            <option>Other</option>
                          </select>
                        </div>

                        <div className="form-group">
                          <label>Priority</label>
                          <select
                            value={form.priority}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                priority: e.target.value,
                              })
                            }
                          >
                            <option>Low</option>
                            <option>Medium</option>
                            <option>High</option>
                            <option>Urgent</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Description</label>
                        <textarea
                          value={form.description}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              description: e.target.value,
                            })
                          }
                          placeholder="Describe the issue"
                          required
                        />
                      </div>

                      <button
                        className="primary-btn"
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? "Submitting..." : "Submit Request"}
                      </button>
                    </form>
                  </div>
                )}

                <div className="list-panel">
                  <div className="list-toolbar">
                    <h3>All Requests</h3>

                    <select
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option>All</option>
                      <option>Pending</option>
                      <option>In Progress</option>
                      <option>Resolved</option>
                      <option>Rejected</option>
                    </select>
                  </div>

                  {filteredRequests.length === 0 ? (
                    <p className="empty-state">
                      No maintenance requests found.
                    </p>
                  ) : (
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Title</th>
                            <th>Property</th>
                            <th>Category</th>
                            <th>Priority</th>
                            <th>Status</th>
                            <th>Date</th>
                            {canManageBookings && <th>Action</th>}
                          </tr>
                        </thead>

                        <tbody>
                          {filteredRequests.map((request) => (
                            <tr key={request._id}>
                              <td>
                                <strong>{request.title}</strong>
                                <small>{request.description}</small>
                              </td>

                              <td>
                                {request.property?.title || "—"}
                              </td>

                              <td>{request.category}</td>

                              <td>
                                <span
                                  className={`priority-badge ${request.priority?.toLowerCase()}`}
                                >
                                  {request.priority}
                                </span>
                              </td>

                              <td>
                                <span
                                  className={`status-badge ${request.status
                                    ?.toLowerCase()
                                    .replace(" ", "-")}`}
                                >
                                  {request.status}
                                </span>
                              </td>

                              <td>{formatDate(request.createdAt)}</td>

                              {canManageBookings && (
                                <td>
                                  <select
                                    value={request.status}
                                    onChange={(e) =>
                                      updateRequest(
                                        request._id,
                                        e.target.value
                                      )
                                    }
                                  >
                                    <option>Pending</option>
                                    <option>In Progress</option>
                                    <option>Resolved</option>
                                    <option>Rejected</option>
                                  </select>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}

            {activePage === "amenities" && (
              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <h2>Property Amenities</h2>
                    <p>Explore and manage available amenities</p>
                  </div>
                </div>

                {canManageAmenities && (
                  <div className="form-panel">
                    <h3>
                      {editingAmenityId
                        ? "Update Amenity"
                        : "Add New Amenity"}
                    </h3>

                    <form onSubmit={saveAmenity}>
                      <div className="form-grid">
                        <div className="form-group">
                          <label>Property</label>
                          <select
                            value={amenityForm.property}
                            onChange={(e) =>
                              setAmenityForm({
                                ...amenityForm,
                                property: e.target.value,
                              })
                            }
                            required
                          >
                            <option value="">Select Property</option>
                            {properties.map((property) => (
                              <option
                                key={property._id}
                                value={property._id}
                              >
                                {property.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label>Amenity Name</label>
                          <input
                            value={amenityForm.name}
                            onChange={(e) =>
                              setAmenityForm({
                                ...amenityForm,
                                name: e.target.value,
                              })
                            }
                            placeholder="Enter amenity name"
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Category</label>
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
                        </div>

                        <div className="form-group">
                          <label>Capacity</label>
                          <input
                            type="number"
                            min="1"
                            value={amenityForm.capacity}
                            onChange={(e) =>
                              setAmenityForm({
                                ...amenityForm,
                                capacity: Number(e.target.value),
                              })
                            }
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Opening Time</label>
                          <input
                            type="time"
                            value={amenityForm.openingTime}
                            onChange={(e) =>
                              setAmenityForm({
                                ...amenityForm,
                                openingTime: e.target.value,
                              })
                            }
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Closing Time</label>
                          <input
                            type="time"
                            value={amenityForm.closingTime}
                            onChange={(e) =>
                              setAmenityForm({
                                ...amenityForm,
                                closingTime: e.target.value,
                              })
                            }
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Maximum Booking Duration (Hours)</label>
                          <input
                            type="number"
                            min="1"
                            max="24"
                            value={amenityForm.maxBookingDurationHours}
                            onChange={(e) =>
                              setAmenityForm({
                                ...amenityForm,
                                maxBookingDurationHours: Number(
                                  e.target.value
                                ),
                              })
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Description</label>
                        <textarea
                          value={amenityForm.description}
                          onChange={(e) =>
                            setAmenityForm({
                              ...amenityForm,
                              description: e.target.value,
                            })
                          }
                          placeholder="Describe this amenity"
                        />
                      </div>

                      <div className="form-group">
                        <label>Available Days</label>

                        <div className="days-grid">
                          {weekdays.map((day) => (
                            <label key={day} className="day-checkbox">
                              <input
                                type="checkbox"
                                checked={amenityForm.availableDays.includes(day)}
                                onChange={(e) => {
                                  const days = e.target.checked
                                    ? [...amenityForm.availableDays, day]
                                    : amenityForm.availableDays.filter(
                                        (item) => item !== day
                                      );

                                  setAmenityForm({
                                    ...amenityForm,
                                    availableDays: days,
                                  });
                                }}
                              />
                              {day}
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="form-actions">
                        <button
                          className="primary-btn"
                          type="submit"
                          disabled={bookingLoading}
                        >
                          {bookingLoading
                            ? "Saving..."
                            : editingAmenityId
                            ? "Update Amenity"
                            : "Add Amenity"}
                        </button>

                        {editingAmenityId && (
                          <button
                            className="secondary-btn"
                            type="button"
                            onClick={cancelAmenityEdit}
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                )}
                                <div className="amenity-grid">
                  {amenities.length === 0 ? (
                    <p className="empty-state">
                      No active amenities available.
                    </p>
                  ) : (
                    amenities.map((amenity) => (
                      <div className="amenity-card" key={amenity._id}>
                        <div className="amenity-icon">🏢</div>

                        <div className="amenity-card-content">
                          <h3>{amenity.name}</h3>
                          <span className="category-label">
                            {amenity.category}
                          </span>

                          <p>
                            {amenity.description ||
                              "No description available."}
                          </p>

                          <div className="amenity-details">
                            <span>
                              <strong>Capacity:</strong> {amenity.capacity}
                            </span>

                            <span>
                              <strong>Hours:</strong>{" "}
                              {amenity.openingTime} - {amenity.closingTime}
                            </span>

                            <span>
                              <strong>Max Duration:</strong>{" "}
                              {amenity.maxBookingDurationHours} hours
                            </span>
                          </div>

                          <div className="amenity-days">
                            <strong>Available:</strong>{" "}
                            {amenity.availableDays?.join(", ") || "All days"}
                          </div>

                          <div className="amenity-actions">
                            <button
                              className="primary-btn"
                              onClick={() => selectAmenity(amenity)}
                            >
                              Book Now
                            </button>

                            {canManageAmenities && (
                              <>
                                <button
                                  className="secondary-btn"
                                  onClick={() => editAmenity(amenity)}
                                >
                                  Edit
                                </button>

                                <button
                                  className="danger-btn"
                                  onClick={() =>
                                    deactivateAmenity(amenity._id)
                                  }
                                >
                                  Deactivate
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {activePage === "book-amenity" && (
              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <h2>Book an Amenity</h2>
                    <p>Choose your preferred date and time slot</p>
                  </div>
                </div>

                <div className="form-panel booking-panel">
                  <form onSubmit={createBooking}>
                    <div className="form-group">
                      <label>Select Amenity</label>

                      <select
                        value={bookingForm.amenity}
                        onChange={(e) =>
                          setBookingForm({
                            ...bookingForm,
                            amenity: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">Choose an amenity</option>

                        {amenities.map((amenity) => (
                          <option key={amenity._id} value={amenity._id}>
                            {amenity.name} - {amenity.category}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedAmenity && (
                      <div className="selected-amenity">
                        <h3>{selectedAmenity.name}</h3>

                        <p>{selectedAmenity.description}</p>

                        <p>
                          Booking Hours: {selectedAmenity.openingTime} -{" "}
                          {selectedAmenity.closingTime}
                        </p>

                        <p>
                          Maximum Duration:{" "}
                          {selectedAmenity.maxBookingDurationHours} hours
                        </p>

                        <p>
                          Available Days:{" "}
                          {selectedAmenity.availableDays?.join(", ")}
                        </p>
                      </div>
                    )}

                    <div className="form-grid">
                      <div className="form-group">
                        <label>Booking Date</label>

                        <input
                          type="date"
                          min={getToday()}
                          value={bookingForm.bookingDate}
                          onChange={(e) =>
                            setBookingForm({
                              ...bookingForm,
                              bookingDate: e.target.value,
                            })
                          }
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>Start Time</label>

                        <input
                          type="time"
                          value={bookingForm.startTime}
                          onChange={(e) =>
                            setBookingForm({
                              ...bookingForm,
                              startTime: e.target.value,
                            })
                          }
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>End Time</label>

                        <input
                          type="time"
                          value={bookingForm.endTime}
                          onChange={(e) =>
                            setBookingForm({
                              ...bookingForm,
                              endTime: e.target.value,
                            })
                          }
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>Number of Guests</label>

                        <input
                          type="number"
                          min="1"
                          max={selectedAmenity?.capacity || 100}
                          value={bookingForm.guests}
                          onChange={(e) =>
                            setBookingForm({
                              ...bookingForm,
                              guests: Number(e.target.value),
                            })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Additional Notes</label>

                      <textarea
                        value={bookingForm.notes}
                        onChange={(e) =>
                          setBookingForm({
                            ...bookingForm,
                            notes: e.target.value,
                          })
                        }
                        placeholder="Any additional information"
                      />
                    </div>

                    <button
                      type="submit"
                      className="primary-btn"
                      disabled={bookingLoading}
                    >
                      {bookingLoading ? "Booking..." : "Confirm Booking"}
                    </button>
                  </form>
                </div>
              </section>
            )}

            {activePage === "my-bookings" && (
              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <h2>Booking Management</h2>
                    <p>View and manage your amenity bookings</p>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={() => {
                      loadBookingData();
                      loadDashboard();
                    }}
                  >
                    ↻ Refresh
                  </button>
                </div>

                <div className="list-panel">
                  {bookings.length === 0 ? (
                    <p className="empty-state">
                      No bookings found.
                    </p>
                  ) : (
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Amenity</th>
                            <th>Property</th>
                            <th>Booked By</th>
                            <th>Date</th>
                            <th>Time</th>
                            <th>Guests</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>

                        <tbody>
                          {bookings.map((booking) => {
                            const isCreator =
                              booking.bookedBy?._id === user?._id ||
                              booking.bookedBy === user?._id;

                            const canCancel =
                              booking.status !== "Cancelled" &&
                              booking.status !== "CheckedIn" &&
                              booking.status !== "Completed" &&
                              (isCreator || isAdmin);

                            return (
                              <tr key={booking._id}>
                                <td>
                                  {booking.amenity?.name || "—"}
                                </td>

                                <td>
                                  {booking.property?.title || "—"}
                                </td>

                                <td>
                                  {booking.bookedBy?.name || "—"}
                                </td>

                                <td>
                                  {formatDate(booking.bookingDate)}
                                </td>

                                <td>
                                  {booking.startTime} - {booking.endTime}
                                </td>

                                <td>{booking.guests}</td>

                                <td>
                                  <span
                                    className={`status-badge ${booking.status
                                      ?.toLowerCase()
                                      .replace(" ", "-")}`}
                                  >
                                    {booking.status}
                                  </span>
                                </td>

                                <td>
                                  <div className="booking-actions">
                                    {canCancel && (
                                      <button
                                        className="danger-btn"
                                        onClick={() =>
                                          cancelBooking(booking._id)
                                        }
                                      >
                                        Cancel
                                      </button>
                                    )}

                                    {canManageBookings &&
                                      booking.status === "Confirmed" && (
                                        <button
                                          className="primary-btn"
                                          onClick={() =>
                                            checkInBooking(booking._id)
                                          }
                                        >
                                          Check In
                                        </button>
                                      )}

                                    {canManageBookings &&
                                      booking.status === "CheckedIn" && (
                                        <button
                                          className="primary-btn"
                                          onClick={() =>
                                            checkOutBooking(booking._id)
                                          }
                                        >
                                          Check Out
                                        </button>
                                      )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}
                      </main>
        </div>
      )}
    </>
  );
}

export default App;