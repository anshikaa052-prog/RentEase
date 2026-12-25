const Property = require("../models/Property");

// Create Property
const createProperty = async (req, res, next) => {
  try {
    if (req.user.role !== "Owner" && req.user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Only Owners and Admins can create properties",
      });
    }

    const {
      title,
      description,
      address,
      city,
      propertyType,
      totalUnits,
    } = req.body;

    if (
      !title ||
      !description ||
      !address ||
      !city ||
      !propertyType ||
      totalUnits === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const property = await Property.create({
      title,
      description,
      address,
      city,
      propertyType,
      totalUnits,
      owner: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Property created successfully",
      property,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Properties
const getProperties = async (req, res, next) => {
  try {
    const filter =
      req.user.role === "Admin" ? {} : { owner: req.user._id };

    const properties = await Property.find(filter).populate(
      "owner",
      "name email"
    );

    res.status(200).json({
      success: true,
      count: properties.length,
      properties,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Property
const getPropertyById = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id).populate(
      "owner",
      "name email"
    );

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    if (
      req.user.role !== "Admin" &&
      property.owner._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.status(200).json({
      success: true,
      property,
    });
  } catch (error) {
    next(error);
  }
};

// Update Property
const updateProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    if (
      req.user.role !== "Admin" &&
      (req.user.role !== "Owner" ||
        property.owner.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "address",
      "city",
      "propertyType",
      "totalUnits",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        property[field] = req.body[field];
      }
    });

    await property.save();

    res.status(200).json({
      success: true,
      message: "Property updated successfully",
      property,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Property
const deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    if (
      req.user.role !== "Admin" &&
      (req.user.role !== "Owner" ||
        property.owner.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    await property.deleteOne();

    res.status(200).json({
      success: true,
      message: "Property deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProperty,
  getProperties,
  getPropertyById,
  updateProperty,
  deleteProperty,
};