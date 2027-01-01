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
  if (!date) return "-";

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

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });
  const [profileSaving, setProfileSaving] = useState(false);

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
  const [adminUsers, setAdminUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("All");
  const [userStatusFilter, setUserStatusFilter] = useState("All");
  const [usersLoading, setUsersLoading] = useState(false);
  const [reportsData, setReportsData] = useState(null);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportDownloading, setReportDownloading] = useState("");

  // Day 15: Advanced Search, Filters and Pagination
  const PAGE_LIMIT = 10;
  const [maintenanceSearch, setMaintenanceSearch] = useState("");
  const [maintenanceStatus, setMaintenanceStatus] = useState("All");
  const [maintenancePriority, setMaintenancePriority] = useState("All");
  const [maintenancePage, setMaintenancePage] = useState(1);
  const [maintenancePageData, setMaintenancePageData] = useState({ requests: [], total: 0, pages: 1 });
  const [maintenancePageLoading, setMaintenancePageLoading] = useState(false);

  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatus, setBookingStatus] = useState("All");
  const [bookingFromDate, setBookingFromDate] = useState("");
  const [bookingToDate, setBookingToDate] = useState("");
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingPageData, setBookingPageData] = useState({ bookings: [], total: 0, pages: 1 });
  const [bookingPageLoading, setBookingPageLoading] = useState(false);

  const [propertySearch, setPropertySearch] = useState("");
  const [propertyCity, setPropertyCity] = useState("");
  const [propertyType, setPropertyType] = useState("All");
  const [propertyPage, setPropertyPage] = useState(1);
  const [propertyPageData, setPropertyPageData] = useState({ properties: [], total: 0, pages: 1 });
  const [propertyPageLoading, setPropertyPageLoading] = useState(false);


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

  useEffect(() => {
    if (user) {
      setProfileForm({ name: user.name || "", email: user.email || "" });
    }
  }, [user]);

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


  // Day 15: Paginated maintenance list
  const loadMaintenancePage = useCallback(async () => {
    if (!token) return;
    try {
      setMaintenancePageLoading(true);
      const params = new URLSearchParams({ page: String(maintenancePage), limit: String(PAGE_LIMIT) });
      if (maintenanceSearch.trim()) params.set("search", maintenanceSearch.trim());
      if (maintenanceStatus !== "All") params.set("status", maintenanceStatus);
      if (maintenancePriority !== "All") params.set("priority", maintenancePriority);
      const response = await fetch(`${API}/api/maintenance?${params}`, { headers: authHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load maintenance requests");
      setMaintenancePageData({ requests: data.requests || [], total: data.total ?? data.count ?? 0, pages: Math.max(1, data.pages || 1) });
    } catch (err) {
      setError(err.message || "Unable to load maintenance requests");
    } finally {
      setMaintenancePageLoading(false);
    }
  }, [token, maintenancePage, maintenanceSearch, maintenanceStatus, maintenancePriority]);

  // Day 15: Paginated bookings list
  const loadBookingPage = useCallback(async () => {
    if (!token) return;
    try {
      setBookingPageLoading(true);
      const params = new URLSearchParams({ page: String(bookingPage), limit: String(PAGE_LIMIT) });
      if (bookingSearch.trim()) params.set("search", bookingSearch.trim());
      if (bookingStatus !== "All") params.set("status", bookingStatus);
      if (bookingFromDate) params.set("fromDate", bookingFromDate);
      if (bookingToDate) params.set("toDate", bookingToDate);
      const response = await fetch(`${API}/api/bookings?${params}`, { headers: authHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load bookings");
      setBookingPageData({ bookings: data.bookings || [], total: data.total ?? data.count ?? 0, pages: Math.max(1, data.pages || 1) });
    } catch (err) {
      setError(err.message || "Unable to load bookings");
    } finally {
      setBookingPageLoading(false);
    }
  }, [token, bookingPage, bookingSearch, bookingStatus, bookingFromDate, bookingToDate]);

  // Day 15: Paginated properties list
  const loadPropertyPage = useCallback(async () => {
    if (!token || !(user?.role === "Admin" || user?.role === "Owner")) return;
    try {
      setPropertyPageLoading(true);
      const params = new URLSearchParams({ page: String(propertyPage), limit: String(PAGE_LIMIT) });
      if (propertySearch.trim()) params.set("search", propertySearch.trim());
      if (propertyCity.trim()) params.set("city", propertyCity.trim());
      if (propertyType !== "All") params.set("propertyType", propertyType);
      const response = await fetch(`${API}/api/properties?${params}`, { headers: authHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load properties");
      setPropertyPageData({ properties: data.properties || [], total: data.total ?? data.count ?? 0, pages: Math.max(1, data.pages || 1) });
    } catch (err) {
      setError(err.message || "Unable to load properties");
    } finally {
      setPropertyPageLoading(false);
    }
  }, [token, user?.role, propertyPage, propertySearch, propertyCity, propertyType]);

  useEffect(() => {
    if (token && activePage === "maintenance") loadMaintenancePage();
  }, [token, activePage, loadMaintenancePage]);

  useEffect(() => {
    if (token && activePage === "my-bookings") loadBookingPage();
  }, [token, activePage, loadBookingPage]);

  useEffect(() => {
    if (token && activePage === "properties") loadPropertyPage();
  }, [token, activePage, loadPropertyPage]);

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


  // Admin User Management
  const loadAdminUsers = async () => {
    if (!token || user?.role !== "Admin") return;

    try {
      setUsersLoading(true);

      const params = new URLSearchParams();
      if (userSearch.trim()) params.set("search", userSearch.trim());
      if (userRoleFilter !== "All") params.set("role", userRoleFilter);
      if (userStatusFilter !== "All") params.set("status", userStatusFilter);

      const response = await fetch(
        `${API}/api/users?${params.toString()}`,
        { headers: authHeaders }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load users");
      }

      setAdminUsers(data.users || []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load users");
    } finally {
      setUsersLoading(false);
    }
  };

  const updateAdminUserStatus = async (id, status) => {
    try {
      const response = await fetch(`${API}/api/users/${id}/status`, {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update user status");
      }

      setAdminUsers((prev) =>
        prev.map((item) => item._id === id ? data.user : item)
      );
      setMessage(`User ${status.toLowerCase()} successfully.`);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteAdminUser = async (id) => {
    if (!window.confirm("Are you sure you want to delete this user?")) return;

    try {
      const response = await fetch(`${API}/api/users/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete user");
      }

      setAdminUsers((prev) => prev.filter((item) => item._id !== id));
      setMessage("User deleted successfully.");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  // Filter maintenance requests
  const filteredRequests =
    filter === "All"
      ? requests
      : requests.filter((request) => request.status === filter);

  // Reports: load summary and recent records
  const loadReports = async () => {
    if (!token || !(user?.role === "Admin" || user?.role === "Owner")) return;

    setReportsLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/reports`, {
        headers: authHeaders,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load reports");
      }

      setReportsData(data);
    } catch (err) {
      setError(err.message || "Unable to load reports");
    } finally {
      setReportsLoading(false);
    }
  };

  // Export reports as CSV
  const downloadReport = async (type) => {
    setReportDownloading(type);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/reports/export?type=${encodeURIComponent(type)}`,
        { headers: authHeaders }
      );

      if (!response.ok) {
        let data = {};
        try {
          data = await response.json();
        } catch {
          data = {};
        }
        throw new Error(data.message || "Unable to export report");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `rentease-${type}-report.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setMessage(`${type} report downloaded successfully.`);
    } catch (err) {
      setError(err.message || "Unable to download report");
    } finally {
      setReportDownloading("");
    }
  };

  // Day 17: Update the signed-in user's profile
  const updateMyProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API}/api/users/profile`, {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          name: profileForm.name.trim(),
          email: profileForm.email.trim().toLowerCase(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update profile");
      }

      setUser(data.user);
      localStorage.setItem("rentease_user", JSON.stringify(data.user));
      setProfileForm({ name: data.user.name, email: data.user.email });
      setMessage(data.message || "Profile updated successfully");
    } catch (err) {
      setError(err.message || "Unable to update profile");
    } finally {
      setProfileSaving(false);
    }
  };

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
                <span className="nav-icon">â€¢</span> Dashboard
              </button>

              <button
                className={activePage === "maintenance" ? "active" : ""}
                onClick={() => setActivePage("maintenance")}
              >
                <span className="nav-icon">â€¢</span> Maintenance
              </button>

              {(isAdmin || isOwner) && (
                <button
                  className={activePage === "properties" ? "active" : ""}
                  onClick={() => { setPropertyPage(1); setActivePage("properties"); }}
                >
                  <span className="nav-icon">â€¢</span> Properties
                </button>
              )}

              <button
                className={activePage === "amenities" ? "active" : ""}
                onClick={() => setActivePage("amenities")}
              >
                <span className="nav-icon">â€¢</span> Amenities
              </button>

              <button
                className={activePage === "book-amenity" ? "active" : ""}
                onClick={() => setActivePage("book-amenity")}
              >
                <span className="nav-icon">â€¢</span> Book Amenity
              </button>

              <button
                className={activePage === "my-bookings" ? "active" : ""}
                onClick={() => setActivePage("my-bookings")}
              >
                <span className="nav-icon">â€¢</span> My Bookings
              </button>

              {(isAdmin || isOwner) && (
                <button
                  className={activePage === "reports" ? "active" : ""}
                  onClick={() => {
                    setActivePage("reports");
                    loadReports();
                  }}
                >
                  <span>Reports</span> Reports & Export
                </button>
              )}

              {isAdmin && (
                <button
                  className={activePage === "users" ? "active" : ""}
                  onClick={() => {
                    setActivePage("users");
                    loadAdminUsers();
                  }}
                >
                  <span>Users</span> User Management
                </button>
              )}

              <button
                className={activePage === "profile" ? "active" : ""}
                onClick={() => {
                  setProfileForm({ name: user?.name || "", email: user?.email || "" });
                  setError("");
                  setMessage("");
                  setActivePage("profile");
                }}
              >
                <span className="nav-icon">â€¢</span> My Profile
              </button>
            </nav>

            <button className="logout-btn" onClick={logout}>
              Logout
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
                    : activePage === "properties"
                    ? "Property Management"
                    : activePage === "amenities"
                    ? "Amenities"
                    : activePage === "book-amenity"
                    ? "Book Amenity"
                    : activePage === "users" ? "User Management" : activePage === "reports" ? "Reports & Export" : activePage === "profile" ? "My Profile" : "My Bookings"}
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
      <span aria-hidden="true">{"\u{1F514}"}</span>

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
                  Ã—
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
                <button onClick={() => setError("")}>Ã—</button>
              </div>
            )}

            {message && (
              <div className="alert success">
                {message}
                <button onClick={() => setMessage("")}>Ã—</button>
              </div>
            )}

            {activePage === "profile" && (
              <section className="content-section profile-section">
                <div className="profile-layout">
                  <div className="profile-summary-card">
                    <div className="profile-avatar">
                      {(user?.name || "U").charAt(0).toUpperCase()}
                    </div>
                    <h2>{user?.name || "User"}</h2>
                    <p>{user?.email || ""}</p>
                    <span className="profile-role-badge">{user?.role || "Tenant"}</span>
                    <div className="profile-account-meta">
                      <span>Account status</span>
                      <strong className={user?.status === "Blocked" ? "status-blocked" : "status-active"}>
                        {user?.status || "Active"}
                      </strong>
                    </div>
                  </div>

                  <div className="profile-form-card">
                    <div className="section-heading">
                      <div>
                        <h2>Personal Information</h2>
                        <p>Update the name and email linked to your RentEase account.</p>
                      </div>
                    </div>

                    <form onSubmit={updateMyProfile}>
                      <div className="form-group">
                        <label htmlFor="profile-name">Full Name</label>
                        <input
                          id="profile-name"
                          type="text"
                          value={profileForm.name}
                          onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                          minLength={2}
                          maxLength={60}
                          autoComplete="name"
                          placeholder="Enter your full name"
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="profile-email">Email Address</label>
                        <input
                          id="profile-email"
                          type="email"
                          value={profileForm.email}
                          onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                          maxLength={120}
                          autoComplete="email"
                          placeholder="Enter your email address"
                          required
                        />
                      </div>

                      <div className="profile-form-actions">
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={profileSaving}
                          onClick={() => setProfileForm({ name: user?.name || "", email: user?.email || "" })}
                        >
                          Reset
                        </button>
                        <button type="submit" className="primary-btn" disabled={profileSaving}>
                          {profileSaving ? "Saving..." : "Save Changes"}
                        </button>
                      </div>
                    </form>

                    <p className="profile-security-note">
                      Your account role and status are managed by the system administrator and cannot be changed here.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {activePage === "dashboard" && (
              <section className="dashboard-section">
                <div className="section-heading">
                  <div>
                    <h2>Overview</h2>
                    <p>Live property, maintenance and amenity performance overview</p>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={() => {
                      loadDashboard();
                      loadBookingData();
                    }}
                  >
                    Refresh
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

                  <div className="stat-card">
                    <span>Resolution Rate</span>
                    <h2>{analytics?.summary?.resolutionRate ?? 0}%</h2>
                  </div>

                  <div className="stat-card">
                    <span>Active Amenities</span>
                    <h2>{analytics?.summary?.activeAmenityRate ?? 0}%</h2>
                  </div>

                  <div className="stat-card">
                    <span>Booking Completion</span>
                    <h2>{analytics?.summary?.bookingCompletionRate ?? 0}%</h2>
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
                        <BarChart data={analytics?.bookingsByStatus || []}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="count" name="Bookings" fill="#16A34A" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="chart-panel">
                    <h2>Monthly Activity (Last 6 Months)</h2>
                    <div className="chart-wrap">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics?.monthlyTrends || []}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="month" />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="requests" name="Maintenance Requests" fill="#2563EB" radius={[5, 5, 0, 0]} />
                          <Bar dataKey="bookings" name="Bookings" fill="#16A34A" radius={[5, 5, 0, 0]} />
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
                  <div className="section-heading">
                    <div><h3>All Maintenance Requests</h3><p>{maintenancePageData.total} total records</p></div>
                    <button className="secondary-btn" onClick={loadMaintenancePage}>Refresh</button>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:"12px",marginBottom:"18px"}}>
                    <input type="search" value={maintenanceSearch} placeholder="Search title, property, category..." onChange={(e) => { setMaintenanceSearch(e.target.value); setMaintenancePage(1); }} />
                    <select value={maintenanceStatus} onChange={(e) => { setMaintenanceStatus(e.target.value); setMaintenancePage(1); }}>
                      <option value="All">All Statuses</option><option>Pending</option><option>In Progress</option><option>Resolved</option><option>Rejected</option>
                    </select>
                    <select value={maintenancePriority} onChange={(e) => { setMaintenancePriority(e.target.value); setMaintenancePage(1); }}>
                      <option value="All">All Priorities</option><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option>
                    </select>
                  </div>
                  {maintenancePageLoading ? <p className="empty-state">Loading maintenance requests...</p> : maintenancePageData.requests.length === 0 ? <p className="empty-state">No maintenance requests found.</p> : (
                    <div className="table-container">
                      <table>
                        <thead><tr><th>Title</th><th>Property</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th>{canManageBookings && <th>Action</th>}</tr></thead>
                        <tbody>
                          {maintenancePageData.requests.map((request) => (
                            <tr key={request._id}>
                              <td><strong>{request.title}</strong><small>{request.description}</small></td>
                              <td>{request.property?.title || "â€”"}</td><td>{request.category}</td>
                              <td><span className={`priority-badge ${request.priority?.toLowerCase()}`}>{request.priority}</span></td>
                              <td><span className={`status-badge ${request.status?.toLowerCase().replace(/\s+/g,"-")}`}>{request.status}</span></td>
                              <td>{formatDate(request.createdAt)}</td>
                              {canManageBookings && <td><select value={request.status} onChange={(e) => updateRequest(request._id,e.target.value)}><option>Pending</option><option>In Progress</option><option>Resolved</option><option>Rejected</option></select></td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"12px",flexWrap:"wrap",marginTop:"18px"}}>
                    <span>Page {maintenancePage} of {maintenancePageData.pages} Â· {maintenancePageData.total} records</span>
                    <div style={{display:"flex",gap:"8px"}}>
                      <button className="secondary-btn" disabled={maintenancePage <= 1 || maintenancePageLoading} onClick={() => setMaintenancePage((p) => Math.max(1,p-1))}>Previous</button>
                      <button className="secondary-btn" disabled={maintenancePage >= maintenancePageData.pages || maintenancePageLoading} onClick={() => setMaintenancePage((p) => p+1)}>Next</button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activePage === "properties" && (isAdmin || isOwner) && (
              <section className="content-section">
                <div className="section-heading">
                  <div><h2>Property Management</h2><p>Search, filter and browse your properties.</p></div>
                  <button className="secondary-btn" onClick={loadPropertyPage}>Refresh</button>
                </div>
                <div className="list-panel">
                  <h3>{propertyPageData.total} Total Properties</h3>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:"12px",margin:"16px 0"}}>
                    <input type="search" value={propertySearch} placeholder="Search title or address..." onChange={(e) => { setPropertySearch(e.target.value); setPropertyPage(1); }} />
                    <input type="text" value={propertyCity} placeholder="Filter by city" onChange={(e) => { setPropertyCity(e.target.value); setPropertyPage(1); }} />
                    <select value={propertyType} onChange={(e) => { setPropertyType(e.target.value); setPropertyPage(1); }}>
                      <option value="All">All Property Types</option><option>Apartment</option><option>House</option><option>Villa</option><option>Commercial</option><option>Other</option>
                    </select>
                  </div>
                  {propertyPageLoading ? <p className="empty-state">Loading properties...</p> : propertyPageData.properties.length === 0 ? <p className="empty-state">No properties found.</p> : (
                    <div className="table-container">
                      <table>
                        <thead><tr><th>Property</th><th>Address</th><th>City</th><th>Type</th><th>Units</th><th>Owner</th></tr></thead>
                        <tbody>{propertyPageData.properties.map((property) => (
                          <tr key={property._id}><td><strong>{property.title || "â€”"}</strong></td><td>{property.address || "â€”"}</td><td>{property.city || "â€”"}</td><td>{property.propertyType || "â€”"}</td><td>{property.totalUnits ?? "â€”"}</td><td>{property.owner?.name || "â€”"}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"12px",flexWrap:"wrap",marginTop:"18px"}}>
                    <span>Page {propertyPage} of {propertyPageData.pages} Â· {propertyPageData.total} records</span>
                    <div style={{display:"flex",gap:"8px"}}>
                      <button className="secondary-btn" disabled={propertyPage <= 1 || propertyPageLoading} onClick={() => setPropertyPage((p) => Math.max(1,p-1))}>Previous</button>
                      <button className="secondary-btn" disabled={propertyPage >= propertyPageData.pages || propertyPageLoading} onClick={() => setPropertyPage((p) => p+1)}>Next</button>
                    </div>
                  </div>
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
                        <div className="amenity-icon">A</div>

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
                    Refresh
                  </button>
                </div>

                <div className="list-panel">
                  <div className="section-heading">
                    <div><h3>Bookings</h3><p>{bookingPageData.total} total records</p></div>
                    <button className="secondary-btn" onClick={() => { loadBookingData(); loadDashboard(); loadBookingPage(); }}>Refresh</button>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:"12px",marginBottom:"18px"}}>
                    <input type="search" value={bookingSearch} placeholder="Search amenity, property, user..." onChange={(e) => { setBookingSearch(e.target.value); setBookingPage(1); }} />
                    <select value={bookingStatus} onChange={(e) => { setBookingStatus(e.target.value); setBookingPage(1); }}>
                      <option value="All">All Statuses</option><option>Pending</option><option>Confirmed</option><option>CheckedIn</option><option>Completed</option><option>Cancelled</option>
                    </select>
                    <div className="form-group"><label>From date</label><input type="date" value={bookingFromDate} onChange={(e) => { setBookingFromDate(e.target.value); setBookingPage(1); }} /></div>
                    <div className="form-group"><label>To date</label><input type="date" value={bookingToDate} min={bookingFromDate || undefined} onChange={(e) => { setBookingToDate(e.target.value); setBookingPage(1); }} /></div>
                  </div>
                  {bookingPageLoading ? <p className="empty-state">Loading bookings...</p> : bookingPageData.bookings.length === 0 ? <p className="empty-state">No bookings found.</p> : (
                    <div className="table-container">
                      <table>
                        <thead><tr><th>Amenity</th><th>Property</th><th>Booked By</th><th>Date</th><th>Time</th><th>Guests</th><th>Status</th><th>Actions</th></tr></thead>
                        <tbody>
                          {bookingPageData.bookings.map((booking) => {
                            const isCreator = booking.bookedBy?._id === user?._id || booking.bookedBy === user?._id;
                            const canCancel = booking.status !== "Cancelled" && booking.status !== "CheckedIn" && booking.status !== "Completed" && (isCreator || isAdmin);
                            return (
                              <tr key={booking._id}>
                                <td>{booking.amenity?.name || "â€”"}</td><td>{booking.property?.title || "â€”"}</td><td>{booking.bookedBy?.name || "â€”"}</td>
                                <td>{formatDate(booking.bookingDate)}</td><td>{booking.startTime} - {booking.endTime}</td><td>{booking.guests}</td>
                                <td><span className={`status-badge ${booking.status?.toLowerCase().replace(/\s+/g,"-")}`}>{booking.status}</span></td>
                                <td><div className="booking-actions">
                                  {canCancel && <button className="danger-btn" onClick={() => cancelBooking(booking._id)}>Cancel</button>}
                                  {canManageBookings && booking.status === "Confirmed" && <button className="primary-btn" onClick={() => checkInBooking(booking._id)}>Check In</button>}
                                  {canManageBookings && booking.status === "CheckedIn" && <button className="primary-btn" onClick={() => checkOutBooking(booking._id)}>Check Out</button>}
                                </div></td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"12px",flexWrap:"wrap",marginTop:"18px"}}>
                    <span>Page {bookingPage} of {bookingPageData.pages} Â· {bookingPageData.total} records</span>
                    <div style={{display:"flex",gap:"8px"}}>
                      <button className="secondary-btn" disabled={bookingPage <= 1 || bookingPageLoading} onClick={() => setBookingPage((p) => Math.max(1,p-1))}>Previous</button>
                      <button className="secondary-btn" disabled={bookingPage >= bookingPageData.pages || bookingPageLoading} onClick={() => setBookingPage((p) => p+1)}>Next</button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activePage === "users" && isAdmin && (
              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <h2>User Management</h2>
                    <p>View, search and manage registered users.</p>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={loadAdminUsers}
                    disabled={usersLoading}
                  >
                    {usersLoading ? "Loading..." : "Refresh"}
                  </button>
                </div>

                <div className="user-management-filters">
                  <input
                    type="text"
                    placeholder="Search by name or email..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") loadAdminUsers();
                    }}
                  />

                  <select
                    value={userRoleFilter}
                    onChange={(e) => {
                      setUserRoleFilter(e.target.value);
                      setTimeout(() => {}, 0);
                    }}
                  >
                    <option value="All">All Roles</option>
                    <option value="Tenant">Tenant</option>
                    <option value="Owner">Owner</option>
                    <option value="Staff">Staff</option>
                    <option value="Admin">Admin</option>
                  </select>

                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value)}
                  >
                    <option value="All">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="Blocked">Blocked</option>
                  </select>

                  <button className="primary-btn" onClick={loadAdminUsers}>
                    Apply Filters
                  </button>
                </div>

                <div className="list-panel">
                  {usersLoading ? (
                    <p className="empty-state">Loading users...</p>
                  ) : adminUsers.length === 0 ? (
                    <p className="empty-state">No users found.</p>
                  ) : (
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Joined</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminUsers.map((item) => (
                            <tr key={item._id}>
                              <td>{item.name}</td>
                              <td>{item.email}</td>
                              <td>{item.role}</td>
                              <td>
                                <span className={`status-badge ${item.status === "Blocked" ? "cancelled" : "completed"}`}>
                                  {item.status || "Active"}
                                </span>
                              </td>
                              <td>{formatDate(item.createdAt)}</td>
                              <td>
                                <div className="booking-actions">
                                  {item.role !== "Admin" && (
                                    <>
                                      <button
                                        className={item.status === "Blocked" ? "primary-btn" : "secondary-btn"}
                                        onClick={() =>
                                          updateAdminUserStatus(
                                            item._id,
                                            item.status === "Blocked" ? "Active" : "Blocked"
                                          )
                                        }
                                      >
                                        {item.status === "Blocked" ? "Unblock" : "Block"}
                                      </button>
                                      <button
                                        className="danger-btn"
                                        onClick={() => deleteAdminUser(item._id)}
                                      >
                                        Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}

            {activePage === "reports" && (isAdmin || isOwner) && (
              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <h2>Reports & Data Export</h2>
                    <p>Review property activity and download reports as CSV files.</p>
                  </div>
                  <button
                    className="secondary-btn"
                    onClick={loadReports}
                    disabled={reportsLoading}
                  >
                    {reportsLoading ? "Refreshing..." : "Refresh Reports"}
                  </button>
                </div>

                <div className="report-export-actions">
                  <button
                    className="primary-btn"
                    onClick={() => downloadReport("maintenance")}
                    disabled={!!reportDownloading}
                  >
                    {reportDownloading === "maintenance" ? "Preparing..." : "Export Maintenance CSV"}
                  </button>
                  <button
                    className="primary-btn"
                    onClick={() => downloadReport("bookings")}
                    disabled={!!reportDownloading}
                  >
                    {reportDownloading === "bookings" ? "Preparing..." : "Export Bookings CSV"}
                  </button>
                  <button
                    className="primary-btn"
                    onClick={() => downloadReport("properties")}
                    disabled={!!reportDownloading}
                  >
                    {reportDownloading === "properties" ? "Preparing..." : "Export Properties CSV"}
                  </button>
                </div>

                {reportsLoading && !reportsData ? (
                  <p className="empty-state">Loading reports...</p>
                ) : reportsData ? (
                  <>
                    <div className="stats-grid reports-summary-grid">
                      <div className="stat-card">
                        <span>Total Properties</span>
                        <h2>{reportsData.summary?.totalProperties ?? 0}</h2>
                      </div>
                      <div className="stat-card">
                        <span>Total Maintenance</span>
                        <h2>{reportsData.summary?.totalMaintenance ?? 0}</h2>
                      </div>
                      <div className="stat-card">
                        <span>Total Bookings</span>
                        <h2>{reportsData.summary?.totalBookings ?? 0}</h2>
                      </div>
                      <div className="stat-card pending">
                        <span>Pending Maintenance</span>
                        <h2>{reportsData.summary?.pendingMaintenance ?? 0}</h2>
                      </div>
                      <div className="stat-card resolved">
                        <span>Resolved Maintenance</span>
                        <h2>{reportsData.summary?.resolvedMaintenance ?? 0}</h2>
                      </div>
                      <div className="stat-card progress">
                        <span>Confirmed Bookings</span>
                        <h2>{reportsData.summary?.confirmedBookings ?? 0}</h2>
                      </div>
                    </div>

                    <div className="report-table-grid">
                      <div className="list-panel report-panel">
                        <div className="section-heading">
                          <div>
                            <h2>Recent Maintenance</h2>
                            <p>Latest 10 maintenance requests</p>
                          </div>
                        </div>
                        {reportsData.recentMaintenance?.length ? (
                          <div className="table-container">
                            <table>
                              <thead>
                                <tr>
                                  <th>Request</th>
                                  <th>Property</th>
                                  <th>Tenant</th>
                                  <th>Category</th>
                                  <th>Priority</th>
                                  <th>Status</th>
                                  <th>Date</th>
                                </tr>
                              </thead>
                              <tbody>
                                {reportsData.recentMaintenance.map((item) => (
                                  <tr key={item._id}>
                                    <td>{item.title}</td>
                                    <td>{item.property?.title || "â€”"}</td>
                                    <td>{item.tenant?.name || "â€”"}</td>
                                    <td>{item.category}</td>
                                    <td>{item.priority}</td>
                                    <td>{item.status}</td>
                                    <td>{formatDate(item.createdAt)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="empty-state">No maintenance records found.</p>
                        )}
                      </div>

                      <div className="list-panel report-panel">
                        <div className="section-heading">
                          <div>
                            <h2>Recent Bookings</h2>
                            <p>Latest 10 amenity bookings</p>
                          </div>
                        </div>
                        {reportsData.recentBookings?.length ? (
                          <div className="table-container">
                            <table>
                              <thead>
                                <tr>
                                  <th>Property</th>
                                  <th>Amenity</th>
                                  <th>Booked By</th>
                                  <th>Date</th>
                                  <th>Time</th>
                                  <th>Guests</th>
                                  <th>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {reportsData.recentBookings.map((item) => (
                                  <tr key={item._id}>
                                    <td>{item.property?.title || "â€”"}</td>
                                    <td>{item.amenity?.name || "â€”"}</td>
                                    <td>{item.bookedBy?.name || "â€”"}</td>
                                    <td>{formatDate(item.bookingDate)}</td>
                                    <td>{item.startTime} - {item.endTime}</td>
                                    <td>{item.guests}</td>
                                    <td>{item.status}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="empty-state">No booking records found.</p>
                        )}
                      </div>

                      <div className="list-panel report-panel">
                        <div className="section-heading">
                          <div>
                            <h2>Properties</h2>
                            <p>Latest 10 properties</p>
                          </div>
                        </div>
                        {reportsData.properties?.length ? (
                          <div className="table-container">
                            <table>
                              <thead>
                                <tr>
                                  <th>Property</th>
                                  <th>City</th>
                                  <th>Type</th>
                                  <th>Units</th>
                                  <th>Owner</th>
                                </tr>
                              </thead>
                              <tbody>
                                {reportsData.properties.map((item) => (
                                  <tr key={item._id}>
                                    <td>{item.title}</td>
                                    <td>{item.city}</td>
                                    <td>{item.propertyType}</td>
                                    <td>{item.totalUnits}</td>
                                    <td>{item.owner?.name || "â€”"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="empty-state">No properties found.</p>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="empty-state">Click Refresh Reports to load report data.</p>
                )}
              </section>
            )}

                      </main>
        </div>
      )}
    </>
  );
}

export default App;

