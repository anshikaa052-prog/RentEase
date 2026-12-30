
const MaintenanceRequest = require("../models/MaintenanceRequest");
const Property = require("../models/Property");
const User = require("../models/User");
const { createNotification } = require("../utils/notificationService");

const emitMaintenanceUpdate = (io, request, eventName) => {
  if (!io || !request) return;

  const rooms = new Set(["role:Admin"]);

  if (request.tenant?._id) {
    rooms.add(`user:${request.tenant._id}`);
  } else if (request.tenant) {
    rooms.add(`user:${request.tenant}`);
  }

  if (request.assignedTo?._id) {
    rooms.add(`user:${request.assignedTo._id}`);
  } else if (request.assignedTo) {
    rooms.add(`user:${request.assignedTo}`);
  }

  const propertyId = request.property?._id || request.property;

  const emitToOwner = async () => {
    if (propertyId) {
      const property = await Property.findById(propertyId).select("owner");

      if (property?.owner) {
        rooms.add(`user:${property.owner}`);
      }
    }

    rooms.forEach((room) => {
      io.to(room).emit(eventName, request);
    });
  };

  emitToOwner().catch((error) => {
    console.error("Socket event error:", error.message);
  });
};

// Create Maintenance Request
const createMaintenanceRequest = async (req, res, next) => {
  try {
    const { property, title, description, category, priority } = req.body;

    if (!property || !title?.trim() || !description?.trim() || !category) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
      });
    }

    if (!/^[0-9a-fA-F]{24}$/.test(property)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    const propertyExists = await Property.findById(property);

    if (!propertyExists) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    // Tenant can only create requests for assigned properties
    if (
      req.user.role === "Tenant" &&
      !propertyExists.tenants.some(
        (tenantId) => tenantId.toString() === req.user._id.toString()
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this property",
      });
    }

    if (req.user.role !== "Tenant") {
      return res.status(403).json({
        success: false,
        message: "Only tenants can create maintenance requests",
      });
    }

    const request = await MaintenanceRequest.create({
      property,
      tenant: req.user._id,
      title,
      description,
      category,
      priority,
    });

    const populatedRequest = await MaintenanceRequest.findById(request._id)
      .populate("property", "title address city")
      .populate("tenant", "name email")
      .populate("assignedTo", "name email");

    const io = req.app.get("io");

    emitMaintenanceUpdate(io, populatedRequest, "maintenance:created");

    // Notify Property Owner and Admins
    const adminUsers = await User.find({ role: "Admin" }).select("_id");

    const recipients = new Set(
      adminUsers.map((admin) => admin._id.toString())
    );

    if (propertyExists.owner) {
      recipients.add(propertyExists.owner.toString());
    }

    await Promise.all(
      [...recipients].map((recipient) =>
        createNotification({
          recipient,
          title: "New Maintenance Request",
          message: `A new maintenance request "${title}" has been submitted.`,
          type: "Maintenance",
          relatedId: request._id,
          relatedModel: "MaintenanceRequest",
          io,
        })
      )
    );

    res.status(201).json({
      success: true,
      message: "Maintenance request created successfully",
      request: populatedRequest,
    });
  } catch (error) {
    next(error);
  }
};


// Get Maintenance Requests with Search, Filters and Pagination
const getMaintenanceRequests = async (req, res, next) => {
  try {
    const {
      search = "",
      status = "",
      priority = "",
      page,
      limit,
    } = req.query;

    const filter = {};

    // Role-based access
    if (req.user.role === "Tenant") {
      filter.tenant = req.user._id;
    } else if (req.user.role === "Owner") {
      const ownedProperties = await Property.find({
        owner: req.user._id,
      }).select("_id");

      filter.property = {
        $in: ownedProperties.map((property) => property._id),
      };
    } else if (req.user.role === "Staff") {
      filter.assignedTo = req.user._id;
    } else if (req.user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const conditions = [filter];

    // Search by title, description, category or property
    if (search.trim()) {
      const safeSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const matchingProperties = await Property.find({
        $or: [
          { title: { $regex: safeSearch, $options: "i" } },
          { address: { $regex: safeSearch, $options: "i" } },
          { city: { $regex: safeSearch, $options: "i" } },
        ],
      }).select("_id");

      conditions.push({
        $or: [
          { title: { $regex: safeSearch, $options: "i" } },
          { description: { $regex: safeSearch, $options: "i" } },
          { category: { $regex: safeSearch, $options: "i" } },
          {
            property: {
              $in: matchingProperties.map((property) => property._id),
            },
          },
        ],
      });
    }

    if (status.trim()) {
      conditions.push({ status: status.trim() });
    }

    if (priority.trim()) {
      conditions.push({ priority: priority.trim() });
    }

    const finalFilter = { $and: conditions };

    const paginationEnabled =
      page !== undefined || limit !== undefined;

    const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const pageLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit, 10) || 10)
    );

    const total = await MaintenanceRequest.countDocuments(finalFilter);

    let query = MaintenanceRequest.find(finalFilter)
      .populate("property", "title address city")
      .populate("tenant", "name email")
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });

    if (paginationEnabled) {
      query = query
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit);
    }

    const requests = await query;

    res.status(200).json({
      success: true,
      count: requests.length,
      total,
      page: paginationEnabled ? currentPage : 1,
      limit: paginationEnabled ? pageLimit : total,
      pages: paginationEnabled
        ? Math.ceil(total / pageLimit)
        : 1,
      requests,
    });
  } catch (error) {
    next(error);
  }
};


// Update Maintenance Request
const updateMaintenanceStatus = async (req, res, next) => {
  try {
    const { status, assignedTo } = req.body;

    const request = await MaintenanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found",
      });
    }

    if (req.user.role === "Tenant") {
      return res.status(403).json({
        success: false,
        message: "Tenants cannot update request status",
      });
    }

    if (req.user.role === "Owner") {
      const property = await Property.findById(request.property);

      if (!property || property.owner.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }
    } else if (req.user.role === "Staff") {
      if (
        !request.assignedTo ||
        request.assignedTo.toString() !== req.user._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "You can only update requests assigned to you",
        });
      }
    } else if (req.user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const previousStatus = request.status;
    const previousAssignedTo = request.assignedTo
      ? request.assignedTo.toString()
      : null;

    const allowedStatuses = [
      "Pending",
      "In Progress",
      "Resolved",
      "Rejected",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance status",
      });
    }

    if (assignedTo !== undefined) {
      if (!["Owner", "Admin"].includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "Only Owners and Admins can assign staff",
        });
      }

      if (assignedTo) {
        if (!/^[0-9a-fA-F]{24}$/.test(assignedTo)) {
          return res.status(400).json({
            success: false,
            message: "Invalid Staff ID",
          });
        }

        const staffExists = await User.findOne({
          _id: assignedTo,
          role: "Staff",
        });

        if (!staffExists) {
          return res.status(400).json({
            success: false,
            message: "Invalid Staff ID",
          });
        }
      }

      request.assignedTo = assignedTo || null;
    }

    if (status) {
      request.status = status;
    }

    if (status === "Resolved") {
      request.resolvedAt = request.resolvedAt || new Date();
    } else if (status && request.resolvedAt) {
      request.resolvedAt = null;
    }

    await request.save();

    const populatedRequest = await MaintenanceRequest.findById(request._id)
      .populate("property", "title address city")
      .populate("tenant", "name email")
      .populate("assignedTo", "name email");

    const io = req.app.get("io");

    emitMaintenanceUpdate(io, populatedRequest, "maintenance:updated");

    // Notify Tenant when maintenance status changes
    if (status && status !== previousStatus) {
      await createNotification({
        recipient: request.tenant,
        title: "Maintenance Status Updated",
        message: `Your maintenance request "${request.title}" is now ${status}.`,
        type: "Maintenance",
        relatedId: request._id,
        relatedModel: "MaintenanceRequest",
        io,
      });
    }

    // Notify newly assigned Staff member
    const currentAssignedTo = request.assignedTo
      ? request.assignedTo.toString()
      : null;

    if (
      currentAssignedTo &&
      currentAssignedTo !== previousAssignedTo
    ) {
      await createNotification({
        recipient: currentAssignedTo,
        title: "Maintenance Request Assigned",
        message: `A maintenance request "${request.title}" has been assigned to you.`,
        type: "Maintenance",
        relatedId: request._id,
        relatedModel: "MaintenanceRequest",
        io,
      });
    }

    res.status(200).json({
      success: true,
      message: "Maintenance request updated successfully",
      request: populatedRequest,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMaintenanceRequest,
  getMaintenanceRequests,
  updateMaintenanceStatus,
};
