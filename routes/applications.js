const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path"); // Fixed: require 'path' correctly
const Application = require("../models/Application");

// Middleware to check if admin is logged in
const isAdmin = (req, res, next) => {
  if (req.session && req.session.adminId) {
    return next();
  }
  return res.status(401).json({
    success: false,
    message: "Unauthorized access",
  });
};

// Multer config - save resumes to /uploads folder
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(file.originalname);
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed!"), false);
    }
  },
});

// === PUBLIC: Submit Application ===
router.post("/", upload.single("resume"), async (req, res) => {
  try {
    const { jobId, fullName, email } = req.body;

    // Validation
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Resume (PDF) is required",
      });
    }

    if (!fullName || !email || !jobId) {
      return res.status(400).json({
        success: false,
        message: "Full Name, Email, and Job ID are required",
      });
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // Create application - jobId is String in model, so safe for "1", "sample", etc.
    const application = new Application({
      jobId: jobId.trim(),
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      resumePath: `/uploads/${req.file.filename}`,
    });

    await application.save();

    res.json({
      success: true,
      message: "Application submitted successfully!",
      applicationId: application._id,
    });
  } catch (err) {
    console.error("Apply error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to submit application. Please try again.",
    });
  }
});

// === ADMIN: Get all applications ===
router.get("/", isAdmin, async (req, res) => {
  try {
    const applications = await Application.find().sort({ appliedAt: -1 });

    res.json({
      success: true,
      data: applications,
    });
  } catch (err) {
    console.error("Fetch applications error:", err);
    res.status(500).json({
      success: false,
      message: "Error fetching applications",
    });
  }
});

// === ADMIN: Update status (accept/reject) ===
router.put("/:id/status", isAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'accepted' or 'rejected'",
      });
    }

    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    res.json({
      success: true,
      message: `Application ${status}!`,
      data: application,
    });
  } catch (err) {
    console.error("Update status error:", err);
    res.status(500).json({
      success: false,
      message: "Error updating application status",
    });
  }
});

module.exports = router;
