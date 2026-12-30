const Property = require("../models/Property");
const User = require("../models/User");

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

// Get Properties with Search, Filters and Pagination
const getProperties = async (req, res, next) => {
  try {
    const {
      search = "",
      city = "",
      propertyType = "",
      page,
      limit,
    } = req.query;

    const filter = {};

    // Role-based access
    if (req.user.role === "Owner") {
      filter.owner = req.user._id;
    } else if (req.user.role === "Tenant") {
      filter.tenants = req.user._id;
    }

    // Search across property fields
    if (search.trim()) {
      const safeSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { description: { $regex: safeSearch, $options: "i" } },
        { address: { $regex: safeSearch, $options: "i" } },
        { city: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (city.trim()) {
      filter.city = { $regex: `^${city.trim()}$`, $options: "i" };
      delete filter.$or;
    }

    if (propertyType.trim()) {
      filter.propertyType = propertyType.trim();
    }

    const paginationEnabled = page !== undefined || limit !== undefined;

    const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const pageLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit, 10) || 10)
    );

    const total = await Property.countDocuments(filter);

    let query = Property.find(filter)
      .populate("owner", "name email")
      .populate("tenants", "name email")
      .sort({ createdAt: -1 });

    if (paginationEnabled) {
      query = query
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit);
    }

    const properties = await query;

    res.status(200).json({
      success: true,
      count: properties.length,
      total,
      page: paginationEnabled ? currentPage : 1,
      limit: paginationEnabled ? pageLimit : total,
      pages: paginationEnabled
        ? Math.ceil(total / pageLimit)
        : 1,
      properties,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Property
const getPropertyById = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id)
      .populate("owner", "name email")
      .populate("tenants", "name email");

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    const isOwner =
      req.user.role === "Owner" &&
      property.owner._id.toString() === req.user._id.toString();

    const isAssignedTenant =
      req.user.role === "Tenant" &&
      property.tenants.some(
        (tenant) => tenant._id.toString() === req.user._id.toString()
      );

    if (req.user.role !== "Admin" && !isOwner && !isAssignedTenant) {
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

// Assign Tenant to Property
const assignTenantToProperty = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Tenant email is required",
      });
    }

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

    const tenant = await User.findOne({
      email: email.trim().toLowerCase(),
      role: "Tenant",
    });

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "Tenant account not found",
      });
    }

    if (
      property.tenants.some(
        (id) => id.toString() === tenant._id.toString()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Tenant is already assigned to this property",
      });
    }

    property.tenants.push(tenant._id);
    await property.save();

    res.status(200).json({
      success: true,
      message: "Tenant assigned successfully",
      property,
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
  assignTenantToProperty,
};