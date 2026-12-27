
const crypto = require("crypto");
const Booking = require("../models/Booking");
const Amenity = require("../models/Amenity");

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

    if (startTime >= endTime) {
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

    // Acquire an atomic lock for this amenity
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

    // Check overlapping bookings while holding the lock
    const nextDay = new Date(date);
nextDay.setUTCDate(nextDay.getUTCDate() + 1);

const conflict = await Booking.findOne({
  amenity: amenityId,
  bookingDate: {
    $gte: date,
    $lt: nextDay,
  },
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

    return res.status(201).json({
      success: true,
      message: "Amenity booked successfully",
      booking,
    });
  } catch (error) {
    next(error);
  } finally {
    // Release only the lock acquired by this request
    if (lockToken && amenityId) {
      try {
        await Amenity.updateOne(
          {
            _id: amenityId,
            bookingLockToken: lockToken,
          },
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

const getBookings = async (req, res, next) => {
  try {
    const filter =
      req.user.role === "Admin"
        ? {}
        : { bookedBy: req.user._id };

    const bookings = await Booking.find(filter)
      .populate("amenity", "name category")
      .populate("property", "title address")
      .populate("bookedBy", "name email")
      .sort({ bookingDate: 1, startTime: 1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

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

    if (booking.status === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "Booking is already cancelled",
      });
    }

    booking.status = "Cancelled";
    await booking.save();

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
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
};
