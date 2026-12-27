
const Amenity = require("../models/Amenity");
const Property = require("../models/Property");

const createAmenity = async (req, res, next) => {
  try {
    const {
      property,
      name,
      description,
      category,
      capacity,
      openingTime,
      closingTime,
      availableDays,
      maxBookingDurationHours,
    } = req.body;

    if (!property || !name || !capacity) {
      return res.status(400).json({
        success: false,
        message: "Property, name and capacity are required",
      });
    }

    const selectedProperty = await Property.findById(property);

    if (!selectedProperty) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    if (
      req.user.role !== "Admin" &&
      selectedProperty.owner.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only add amenities to your own property",
      });
    }

    if (
      openingTime &&
      closingTime &&
      openingTime >= closingTime
    ) {
      return res.status(400).json({
        success: false,
        message: "Closing time must be later than opening time",
      });
    }

    const amenity = await Amenity.create({
      property,
      name,
      description,
      category,
      capacity,
      openingTime,
      closingTime,
      availableDays,
      maxBookingDurationHours,
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Amenity created successfully",
      amenity,
    });
  } catch (error) {
    next(error);
  }
};

const getAmenities = async (req, res, next) => {
  try {
    const { property } = req.query;

    const filter = { isActive: true };

    if (property) {
      filter.property = property;
    }

    const amenities = await Amenity.find(filter)
      .populate("property", "title address")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: amenities.length,
      amenities,
    });
  } catch (error) {
    next(error);
  }
};

const updateAmenity = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);

    if (!amenity) {
      return res.status(404).json({
        success: false,
        message: "Amenity not found",
      });
    }

    const property = await Property.findById(amenity.property);

    if (
      req.user.role !== "Admin" &&
      (!property ||
        property.owner.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot update this amenity",
      });
    }

    const allowedFields = [
      "name",
      "description",
      "category",
      "capacity",
      "openingTime",
      "closingTime",
      "availableDays",
      "maxBookingDurationHours",
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        amenity[field] = req.body[field];
      }
    }

    if (
      amenity.openingTime >= amenity.closingTime
    ) {
      return res.status(400).json({
        success: false,
        message: "Closing time must be later than opening time",
      });
    }

    await amenity.save();

    res.status(200).json({
      success: true,
      message: "Amenity updated successfully",
      amenity,
    });
  } catch (error) {
    next(error);
  }
};

const deactivateAmenity = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);

    if (!amenity) {
      return res.status(404).json({
        success: false,
        message: "Amenity not found",
      });
    }

    const property = await Property.findById(amenity.property);

    if (
      req.user.role !== "Admin" &&
      (!property ||
        property.owner.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot deactivate this amenity",
      });
    }

    amenity.isActive = false;
    await amenity.save();

    res.status(200).json({
      success: true,
      message: "Amenity deactivated successfully",
      amenity,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createAmenity,
  getAmenities,
  updateAmenity,
  deactivateAmenity,
};
