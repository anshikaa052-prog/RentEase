const MaintenanceRequest = require("../models/MaintenanceRequest");
const Booking = require("../models/Booking");
const Amenity = require("../models/Amenity");
const Property = require("../models/Property");
const User = require("../models/User");

const formatStats = (stats, labels) =>
  labels.map((label) => ({
    name: label,
    count: stats.find((item) => item._id === label)?.count || 0,
  }));

const getMonthBuckets = () => {
  const buckets = [];
  const now = new Date();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    buckets.push({
      key: `${year}-${month}`,
      month: date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      requests: 0,
      bookings: 0,
    });
  }
  return buckets;
};

const getAnalytics = async (req, res, next) => {
  try {
    const role = req.user.role;
    const userId = req.user._id;

    let propertyFilter = {};
    let maintenanceFilter = {};
    let bookingFilter = {};
    let amenityFilter = {};

    // Keep analytics scoped to the signed-in user's permitted records.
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
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const monthBuckets = getMonthBuckets();
    const firstMonth = monthBuckets[0].key;
    const [firstYear, firstMonthNumber] = firstMonth.split("-").map(Number);
    const trendStartDate = new Date(firstYear, firstMonthNumber - 1, 1);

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
      monthlyRequestStats,
      monthlyBookingStats,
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
      MaintenanceRequest.aggregate([
        { $match: { ...maintenanceFilter, createdAt: { $gte: trendStartDate } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "+05:30" },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Booking.aggregate([
        { $match: { ...bookingFilter, createdAt: { $gte: trendStartDate } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "+05:30" },
            },
            count: { $sum: 1 },
          },
        },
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
      "Pending", "In Progress", "Resolved", "Rejected",
    ]);
    const bookingsByStatus = formatStats(bookingStatuses, [
      "Pending", "Confirmed", "CheckedIn", "Completed", "Cancelled",
    ]);
    const maintenanceByPriority = formatStats(priorityStats, [
      "Low", "Medium", "High", "Urgent",
    ]);

    const monthlyTrends = monthBuckets.map((bucket) => ({
      ...bucket,
      requests: monthlyRequestStats.find((item) => item._id === bucket.key)?.count || 0,
      bookings: monthlyBookingStats.find((item) => item._id === bucket.key)?.count || 0,
    }));

    const resolvedRequests = maintenanceByStatus.find((item) => item.name === "Resolved").count;
    const completedBookings = bookingsByStatus.find((item) => item.name === "Completed").count;
    const summary = {
      totalProperties,
      totalAmenities,
      activeAmenities,
      totalRequests,
      totalBookings,
      totalUsers,
      pendingRequests: maintenanceByStatus.find((item) => item.name === "Pending").count,
      inProgressRequests: maintenanceByStatus.find((item) => item.name === "In Progress").count,
      resolvedRequests,
      rejectedRequests: maintenanceByStatus.find((item) => item.name === "Rejected").count,
      resolutionRate: totalRequests ? Math.round((resolvedRequests / totalRequests) * 100) : 0,
      activeAmenityRate: totalAmenities ? Math.round((activeAmenities / totalAmenities) * 100) : 0,
      bookingCompletionRate: totalBookings ? Math.round((completedBookings / totalBookings) * 100) : 0,
    };

    return res.status(200).json({
      success: true,
      analytics: {
        role,
        summary,
        maintenanceByStatus,
        bookingsByStatus,
        maintenanceByPriority,
        monthlyTrends,
        recentRequests,
        recentBookings,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getAnalytics };
