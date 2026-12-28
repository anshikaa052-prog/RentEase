const MaintenanceRequest = require("../models/MaintenanceRequest");
const Booking = require("../models/Booking");
const Amenity = require("../models/Amenity");
const Property = require("../models/Property");
const User = require("../models/User");

const formatStats = (stats, labels) => {
  return labels.map((label) => ({
    name: label,
    count: stats.find((item) => item._id === label)?.count || 0,
  }));
};

const getAnalytics = async (req, res, next) => {
  try {
    const role = req.user.role;
    const userId = req.user._id;

    let propertyFilter = {};
    let maintenanceFilter = {};
    let bookingFilter = {};
    let amenityFilter = {};

    // Role-based data access
    if (role === "Owner") {
      const properties = await Property.find({ owner: userId }).select("_id");
      const propertyIds = properties.map((item) => item._id);

      propertyFilter = { _id: { $in: propertyIds } };
      maintenanceFilter = { property: { $in: propertyIds } };
      bookingFilter = { property: { $in: propertyIds } };
      amenityFilter = { property: { $in: propertyIds } };
    } else if (role === "Tenant") {
      propertyFilter = { _id: { $in: [] } };
      maintenanceFilter = { tenant: userId };
      bookingFilter = { bookedBy: userId };
      amenityFilter = { isActive: true };
    } else if (role === "Staff") {
      propertyFilter = { _id: { $in: [] } };
      maintenanceFilter = { assignedTo: userId };
      bookingFilter = { _id: { $in: [] } };
      amenityFilter = { _id: { $in: [] } };
    } else if (role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const [
      totalProperties,
      totalAmenities,
      activeAmenities,
      totalRequests,
      totalBookings,
      totalUsers,
      maintenanceStatuses,
      bookingStatuses,
      priorityStats,
      recentRequests,
      recentBookings,
    ] = await Promise.all([
      Property.countDocuments(propertyFilter),
      Amenity.countDocuments(amenityFilter),
      Amenity.countDocuments({ ...amenityFilter, isActive: true }),
      MaintenanceRequest.countDocuments(maintenanceFilter),
      Booking.countDocuments(bookingFilter),
      role === "Admin" ? User.countDocuments() : Promise.resolve(null),

      MaintenanceRequest.aggregate([
        { $match: maintenanceFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      Booking.aggregate([
        { $match: bookingFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      MaintenanceRequest.aggregate([
        { $match: maintenanceFilter },
        { $group: { _id: "$priority", count: { $sum: 1 } } },
      ]),

      MaintenanceRequest.find(maintenanceFilter)
        .populate("property", "title")
        .populate("tenant", "name")
        .populate("assignedTo", "name")
        .sort({ createdAt: -1 })
        .limit(5),

      Booking.find(bookingFilter)
        .populate("amenity", "name")
        .populate("property", "title")
        .populate("bookedBy", "name")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const maintenanceByStatus = formatStats(maintenanceStatuses, [
      "Pending",
      "In Progress",
      "Resolved",
      "Rejected",
    ]);

    const bookingsByStatus = formatStats(bookingStatuses, [
      "Pending",
      "Confirmed",
      "CheckedIn",
      "Completed",
      "Cancelled",
    ]);

    const maintenanceByPriority = formatStats(priorityStats, [
      "Low",
      "Medium",
      "High",
      "Urgent",
    ]);

    res.status(200).json({
      success: true,
      analytics: {
        role,
        summary: {
          totalProperties,
          totalAmenities,
          activeAmenities,
          totalRequests,
          totalBookings,
          totalUsers,
          pendingRequests:
            maintenanceByStatus.find((item) => item.name === "Pending").count,
          inProgressRequests:
            maintenanceByStatus.find((item) => item.name === "In Progress").count,
          resolvedRequests:
            maintenanceByStatus.find((item) => item.name === "Resolved").count,
          rejectedRequests:
            maintenanceByStatus.find((item) => item.name === "Rejected").count,
        },
        maintenanceByStatus,
        bookingsByStatus,
        maintenanceByPriority,
        recentRequests,
        recentBookings,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAnalytics };