const crypto = require("crypto");
const Booking = require("../models/Booking");
const Amenity = require("../models/Amenity");
const Property = require("../models/Property");
const { createNotification } = require("../utils/notificationService");
const User = require("../models/User");

const canManageBooking = async (booking, user) => {
  if (user.role === "Admin") return true;
  if (user.role !== "Owner") return false;

  const property = await Property.findById(booking.property);
  return property && property.owner.toString() === user._id.toString();
};

// Create Booking
const createBooking = async (req, res, next) => {
  let lockToken = null;
  let amenityId = null;

  try {
    const {
      amenity,
      bookingDate,
      startTime,
      endTime,
      guests = 1,
      notes = "",
    } = req.body;

    if (!amenity || !bookingDate || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: "Amenity, date, start time and end time are required",
      });
    }

    const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      return res.status(400).json({
        success: false,
        message: "Time must be in HH:MM format",
      });
    }

    const startMinutes =
      Number(startTime.slice(0, 2)) * 60 +
      Number(startTime.slice(3, 5));

    const endMinutes =
      Number(endTime.slice(0, 2)) * 60 +
      Number(endTime.slice(3, 5));

    if (endMinutes <= startMinutes) {
      return res.status(400).json({
        success: false,
        message: "End time must be later than start time",
      });
    }

    if (!Number.isInteger(Number(guests)) || Number(guests) < 1) {
      return res.status(400).json({
        success: false,
        message: "Guests must be at least 1",
      });
    }

    const date = new Date(bookingDate);

    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking date",
      });
    }

    date.setUTCHours(0, 0, 0, 0);

    const selectedAmenity = await Amenity.findById(amenity);

    if (!selectedAmenity || !selectedAmenity.isActive) {
      return res.status(404).json({
        success: false,
        message: "Amenity not found or inactive",
      });
    }

    if (Number(guests) > selectedAmenity.capacity) {
      return res.status(400).json({
        success: false,
        message: `Maximum capacity is ${selectedAmenity.capacity}`,
      });
    }

    if (
      startTime < selectedAmenity.openingTime ||
      endTime > selectedAmenity.closingTime
    ) {
      return res.status(400).json({
        success: false,
        message: `Booking hours must be between ${selectedAmenity.openingTime} and ${selectedAmenity.closingTime}`,
      });
    }

    const weekdays = [
      "Sunday", "Monday", "Tuesday", "Wednesday",
      "Thursday", "Friday", "Saturday",
    ];

    const bookingDay = weekdays[date.getUTCDay()];

    if (!selectedAmenity.availableDays.includes(bookingDay)) {
      return res.status(400).json({
        success: false,
        message: `Amenity is not available on ${bookingDay}`,
      });
    }

    const maxDuration = Number(
      selectedAmenity.maxBookingDurationHours
    );

    if (
      !Number.isFinite(maxDuration) ||
      maxDuration < 1 ||
      maxDuration > 24
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid amenity maximum booking duration",
      });
    }

    const durationMinutes = endMinutes - startMinutes;
    const maxDurationMinutes = maxDuration * 60;

    if (durationMinutes > maxDurationMinutes) {
      return res.status(400).json({
        success: false,
        message: `Maximum booking duration is ${maxDuration} hours`,
      });
    }

    // Acquire atomic amenity lock
    lockToken = crypto.randomUUID();
    amenityId = selectedAmenity._id;

    const lockedAmenity = await Amenity.findOneAndUpdate(
      {
        _id: amenityId,
        isActive: true,
        $or: [
          { bookingLockUntil: null },
          { bookingLockUntil: { $exists: false } },
          { bookingLockUntil: { $lte: new Date() } },
        ],
      },
      {
        $set: {
          bookingLockUntil: new Date(Date.now() + 30000),
          bookingLockToken: lockToken,
        },
      },
      { new: true }
    );

    if (!lockedAmenity) {
      lockToken = null;
      return res.status(409).json({
        success: false,
        message: "Another booking is being processed. Please try again.",
      });
    }

    // Check overlapping bookings
    const nextDay = new Date(date);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);

    const conflict = await Booking.findOne({
      amenity: amenityId,
      bookingDate: { $gte: date, $lt: nextDay },
      status: { $ne: "Cancelled" },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: "This amenity is already booked during the selected time",
      });
    }

    const booking = await Booking.create({
      amenity: amenityId,
      property: selectedAmenity.property,
      bookedBy: req.user._id,
      bookingDate: date,
      startTime,
      endTime,
      guests: Number(guests),
      notes,
    });

    // Notify Property Owner
    const property = await Property.findById(selectedAmenity.property);
    const io = req.app.get("io");

    if (property?.owner) {
      await createNotification({
        recipient: property.owner,
        title: "New Amenity Booking",
        message: `A new booking has been created for ${selectedAmenity.name}.`,
        type: "Booking",
        relatedId: booking._id,
        relatedModel: "Booking",
        io,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Amenity booked successfully",
      booking,
    });
  } catch (error) {
    next(error);
  } finally {
    if (lockToken && amenityId) {
      try {
        await Amenity.updateOne(
          { _id: amenityId, bookingLockToken: lockToken },
          {
            $set: {
              bookingLockUntil: null,
              bookingLockToken: null,
            },
          }
        );
      } catch (releaseError) {
        console.error("Booking lock release failed:", releaseError.message);
      }
    }
  }
};

// Get Bookings with Search, Filters and Pagination
const getBookings = async (req, res, next) => {
  try {
    const {
      search = "",
      status = "",
      fromDate = "",
      toDate = "",
      page,
      limit,
    } = req.query;

    const filter = {};

    // Role-based access
    if (req.user.role !== "Admin") {
      filter.bookedBy = req.user._id;
    }

    const conditions = [filter];

    // Search across amenity, property and user details
    if (search.trim()) {
      const safeSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = { $regex: safeSearch, $options: "i" };

      const [amenities, properties, users] = await Promise.all([
        Amenity.find({
          $or: [{ name: regex }, { category: regex }],
        }).select("_id"),

        Property.find({
          $or: [
            { title: regex },
            { address: regex },
            { city: regex },
          ],
        }).select("_id"),

        User.find({
          $or: [{ name: regex }, { email: regex }],
        }).select("_id"),
      ]);

      conditions.push({
        $or: [
          {
            amenity: {
              $in: amenities.map((item) => item._id),
            },
          },
          {
            property: {
              $in: properties.map((item) => item._id),
            },
          },
          {
            bookedBy: {
              $in: users.map((item) => item._id),
            },
          },
        ],
      });
    }

    if (status.trim()) {
      conditions.push({ status: status.trim() });
    }

    // Booking date filters
    if (fromDate || toDate) {
      const dateFilter = {};

      if (fromDate) {
        const start = new Date(fromDate);
        if (Number.isNaN(start.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid fromDate",
          });
        }
        start.setHours(0, 0, 0, 0);
        dateFilter.$gte = start;
      }

      if (toDate) {
        const end = new Date(toDate);
        if (Number.isNaN(end.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid toDate",
          });
        }
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }

      conditions.push({ bookingDate: dateFilter });
    }

    const finalFilter = { $and: conditions };

    const paginationEnabled =
      page !== undefined || limit !== undefined;

    const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const pageLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit, 10) || 10)
    );

    const total = await Booking.countDocuments(finalFilter);

    let query = Booking.find(finalFilter)
      .populate("amenity", "name category")
      .populate("property", "title address")
      .populate("bookedBy", "name email")
      .sort({ bookingDate: 1, startTime: 1 });

    if (paginationEnabled) {
      query = query
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit);
    }

    const bookings = await query;

    res.status(200).json({
      success: true,
      count: bookings.length,
      total,
      page: paginationEnabled ? currentPage : 1,
      limit: paginationEnabled ? pageLimit : total,
      pages: paginationEnabled
        ? Math.ceil(total / pageLimit)
        : 1,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};


// Cancel Booking
const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (
      req.user.role !== "Admin" &&
      booking.bookedBy.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot cancel this booking",
      });
    }

    if (["Cancelled", "CheckedIn", "Completed"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Booking cannot be cancelled when status is ${booking.status}`,
      });
    }

    booking.status = "Cancelled";
    await booking.save();

    const io = req.app.get("io");

    // Notify Property Owner
    const property = await Property.findById(booking.property);

    if (property?.owner) {
      await createNotification({
        recipient: property.owner,
        title: "Booking Cancelled",
        message: "An amenity booking has been cancelled.",
        type: "Booking",
        relatedId: booking._id,
        relatedModel: "Booking",
        io,
      });
    }

    // Notify Tenant when cancellation is performed by Admin
    if (
      req.user.role === "Admin" &&
      booking.bookedBy.toString() !== req.user._id.toString()
    ) {
      await createNotification({
        recipient: booking.bookedBy,
        title: "Booking Cancelled",
        message: "Your amenity booking has been cancelled by an Admin.",
        type: "Booking",
        relatedId: booking._id,
        relatedModel: "Booking",
        io,
      });
    }

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      booking,
    });
  } catch (error) {
    next(error);
  }
};

// Check In Booking
const checkInBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (!(await canManageBooking(booking, req.user))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to check in this booking",
      });
    }

    if (booking.status !== "Confirmed") {
      return res.status(400).json({
        success: false,
        message: "Only confirmed bookings can be checked in",
      });
    }

    booking.status = "CheckedIn";
    booking.checkedInAt = new Date();
    await booking.save();

    await createNotification({
      recipient: booking.bookedBy,
      title: "Booking Check-In",
      message: "Your amenity booking has been checked in successfully.",
      type: "Booking",
      relatedId: booking._id,
      relatedModel: "Booking",
      io: req.app.get("io"),
    });

    res.status(200).json({
      success: true,
      message: "Booking check-in successful",
      booking,
    });
  } catch (error) {
    next(error);
  }
};

// Check Out Booking
const checkOutBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (!(await canManageBooking(booking, req.user))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to check out this booking",
      });
    }

    if (booking.status !== "CheckedIn") {
      return res.status(400).json({
        success: false,
        message: "Booking must be checked in before check-out",
      });
    }

    booking.status = "Completed";
    booking.checkedOutAt = new Date();
    await booking.save();

    await createNotification({
      recipient: booking.bookedBy,
      title: "Booking Completed",
      message: "Your amenity booking has been checked out successfully.",
      type: "Booking",
      relatedId: booking._id,
      relatedModel: "Booking",
      io: req.app.get("io"),
    });

    res.status(200).json({
      success: true,
      message: "Booking check-out successful",
      booking,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBooking,
  getBookings,
  cancelBooking,
  checkInBooking,
  checkOutBooking,
};