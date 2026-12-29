const Property = require("../models/Property");
const MaintenanceRequest = require("../models/MaintenanceRequest");
const Booking = require("../models/Booking");

const csvEscape = (value) => {
  if (value === null || value === undefined) return '""';

  const text = value instanceof Date
    ? value.toISOString()
    : String(value);

  return `"${text.replace(/"/g, '""')}"`;
};

const createCSV = (headers, rows) => {
  return [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => row.map(csvEscape).join(",")),
  ].join("\n");
};

const getReportFilters = async (user) => {
  if (user.role === "Admin") {
    return {
      propertyFilter: {},
      maintenanceFilter: {},
      bookingFilter: {},
    };
  }

  const properties = await Property.find({ owner: user._id }).select("_id");
  const propertyIds = properties.map((property) => property._id);

  return {
    propertyFilter: { owner: user._id },
    maintenanceFilter: { property: { $in: propertyIds } },
    bookingFilter: { property: { $in: propertyIds } },
  };
};

const getReports = async (req, res, next) => {
  try {
    const { propertyFilter, maintenanceFilter, bookingFilter } =
      await getReportFilters(req.user);

    const [
      totalProperties,
      totalMaintenance,
      totalBookings,
      maintenanceByStatus,
      bookingsByStatus,
      recentMaintenance,
      recentBookings,
      properties,
    ] = await Promise.all([
      Property.countDocuments(propertyFilter),
      MaintenanceRequest.countDocuments(maintenanceFilter),
      Booking.countDocuments(bookingFilter),

      MaintenanceRequest.aggregate([
        { $match: maintenanceFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),

      Booking.aggregate([
        { $match: bookingFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),

      MaintenanceRequest.find(maintenanceFilter)
        .populate("property", "title city")
        .populate("tenant", "name email")
        .populate("assignedTo", "name")
        .sort({ createdAt: -1 })
        .limit(10),

      Booking.find(bookingFilter)
        .populate("property", "title city")
        .populate("amenity", "name")
        .populate("bookedBy", "name email")
        .sort({ createdAt: -1 })
        .limit(10),

      Property.find(propertyFilter)
        .populate("owner", "name email")
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    res.status(200).json({
      success: true,
      summary: {
        totalProperties,
        totalMaintenance,
        totalBookings,
        pendingMaintenance:
          maintenanceByStatus.find((item) => item._id === "Pending")?.count || 0,
        resolvedMaintenance:
          maintenanceByStatus.find((item) => item._id === "Resolved")?.count || 0,
        confirmedBookings:
          bookingsByStatus.find((item) => item._id === "Confirmed")?.count || 0,
      },
      maintenanceByStatus,
      bookingsByStatus,
      recentMaintenance,
      recentBookings,
      properties,
    });
  } catch (error) {
    next(error);
  }
};

const exportReport = async (req, res, next) => {
  try {
    const { type } = req.query;

    const allowedTypes = ["maintenance", "bookings", "properties"];

    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report type. Use maintenance, bookings or properties.",
      });
    }

    const { propertyFilter, maintenanceFilter, bookingFilter } =
      await getReportFilters(req.user);

    let headers = [];
    let rows = [];

    if (type === "maintenance") {
      const records = await MaintenanceRequest.find(maintenanceFilter)
        .populate("property", "title city")
        .populate("tenant", "name email")
        .populate("assignedTo", "name")
        .sort({ createdAt: -1 });

      headers = [
        "Request ID",
        "Title",
        "Property",
        "City",
        "Tenant",
        "Tenant Email",
        "Category",
        "Priority",
        "Status",
        "Assigned Staff",
        "Created At",
        "Updated At",
      ];

      rows = records.map((item) => [
        item._id,
        item.title,
        item.property?.title,
        item.property?.city,
        item.tenant?.name,
        item.tenant?.email,
        item.category,
        item.priority,
        item.status,
        item.assignedTo?.name,
        item.createdAt,
        item.updatedAt,
      ]);
    }

    if (type === "bookings") {
      const records = await Booking.find(bookingFilter)
        .populate("property", "title city")
        .populate("amenity", "name")
        .populate("bookedBy", "name email")
        .sort({ createdAt: -1 });

      headers = [
        "Booking ID",
        "Property",
        "City",
        "Amenity",
        "Booked By",
        "Email",
        "Booking Date",
        "Start Time",
        "End Time",
        "Guests",
        "Status",
        "Created At",
      ];

      rows = records.map((item) => [
        item._id,
        item.property?.title,
        item.property?.city,
        item.amenity?.name,
        item.bookedBy?.name,
        item.bookedBy?.email,
        item.bookingDate,
        item.startTime,
        item.endTime,
        item.guests,
        item.status,
        item.createdAt,
      ]);
    }

    if (type === "properties") {
      const records = await Property.find(propertyFilter)
        .populate("owner", "name email")
        .populate("tenants", "name email")
        .sort({ createdAt: -1 });

      headers = [
        "Property ID",
        "Title",
        "Address",
        "City",
        "Property Type",
        "Total Units",
        "Owner",
        "Owner Email",
        "Tenant Count",
        "Created At",
      ];

      rows = records.map((item) => [
        item._id,
        item.title,
        item.address,
        item.city,
        item.propertyType,
        item.totalUnits,
        item.owner?.name,
        item.owner?.email,
        item.tenants?.length || 0,
        item.createdAt,
      ]);
    }

    const csv = "\uFEFF" + createCSV(headers, rows);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="rentease-${type}-report.csv"`
    );

    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getReports,
  exportReport,
};
