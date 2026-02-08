// server.js - FINAL BEST VERSION with MinIO (AWS SDK v3 - No Warning)
// Stable, uploads to MinIO, serves frontend perfectly, admin CRUD + reject deletes

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const multerS3 = require("multer-s3-v3");
const { S3Client } = require("@aws-sdk/client-s3");
const path = require("path");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend from 'public' folder (inside backend)
app.use(express.static(path.join(__dirname, "public")));

// Serve admin views
app.use("/views", express.static(path.join(__dirname, "views")));

// Session for admin login
app.use(
  session({
    secret: process.env.SESSION_SECRET || "super-secret-key-12345",
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
    cookie: { maxAge: 24 * 60 * 60 * 1000 }, // 1 day
  }),
);

// MongoDB Connection
const mongoURI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/jobportal";

mongoose
  .connect(mongoURI)
  .then(() => console.log("✅ MongoDB connected successfully"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// MinIO Setup - AWS SDK v3
const s3Client = new S3Client({
  endpoint: `http://${process.env.MINIO_ENDPOINT || "localhost"}:${process.env.MINIO_PORT || 9000}`,
  region: "us-east-1", // Dummy for MinIO
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY || "admin",
    secretAccessKey: process.env.MINIO_SECRET_KEY || "admin12345",
  },
  forcePathStyle: true,
});

// Multer with MinIO v3
const upload = multer({
  storage: multerS3({
    s3: s3Client,
    bucket: process.env.MINIO_BUCKET || "job-portal-uploads",
    metadata: (req, file, cb) => cb(null, { fieldName: file.fieldname }),
    key: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files allowed"), false);
  },
});

// Models
const Job = mongoose.model(
  "Job",
  new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    location: { type: String, default: "Remote" },
    salary: { type: String, default: "Competitive" },
    type: { type: String, default: "Full-Time" },
    company: { type: String, default: "Belay Tech" },
    createdAt: { type: Date, default: Date.now },
  }),
);

const Application = mongoose.model(
  "Application",
  new mongoose.Schema({
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    resumePath: { type: String, required: true },
    resumeUrl: { type: String },
    status: { type: String, default: "pending" },
    appliedAt: { type: Date, default: Date.now },
  }),
);

const Admin = mongoose.model(
  "Admin",
  new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  }),
);

// Routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Get all jobs (public)
app.get("/api/jobs", async (req, res) => {
  try {
    const jobs = await Job.find().sort({ createdAt: -1 });
    res.json({ success: true, data: jobs });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error fetching jobs" });
  }
});

// Get single job (public)
app.get("/api/jobs/:id", async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job)
      return res.status(404).json({ success: false, message: "Job not found" });
    res.json({ success: true, data: job });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Create new job (public for now)
app.post("/api/jobs", async (req, res) => {
  try {
    const newJob = new Job(req.body);
    await newJob.save();
    res.status(201).json({
      success: true,
      message: "Job created successfully!",
      jobId: newJob._id.toString(),
      job: newJob,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error creating job" });
  }
});

// Submit application - uploads to MinIO
app.post("/api/apply", upload.single("resume"), async (req, res) => {
  try {
    const { jobId, fullName, email } = req.body;

    if (!req.file)
      return res
        .status(400)
        .json({ success: false, message: "Resume PDF required" });
    if (!jobId || !fullName || !email)
      return res
        .status(400)
        .json({ success: false, message: "All fields required" });

    const jobExists = await Job.findById(jobId);
    if (!jobExists)
      return res.status(404).json({ success: false, message: "Job not found" });

    const application = new Application({
      jobId,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      resumePath: req.file.key,
      resumeUrl: `http://${process.env.MINIO_ENDPOINT || "localhost"}:${process.env.MINIO_PORT || 9000}/${process.env.MINIO_BUCKET || "job-portal-uploads"}/${req.file.key}`,
    });

    await application.save();

    res.json({
      success: true,
      message: "Application submitted successfully!",
      applicationId: application._id,
    });
  } catch (err) {
    console.error("Apply error:", err);
    res.status(500).json({ success: false, message: "Failed: " + err.message });
  }
});

// Admin Login
app.post("/api/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const admin = await Admin.findOne({ username });
    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.json({ success: false, message: "Invalid credentials" });
    }
    req.session.adminId = admin._id;
    res.json({ success: true, message: "Logged in", username });
  } catch (err) {
    res.json({ success: false, message: "Server error" });
  }
});

// Admin Logout
app.post("/api/admin/logout", (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: "Logged out" });
});

// Protect admin routes
const isAdmin = (req, res, next) => {
  if (req.session.adminId) next();
  else res.status(401).json({ success: false, message: "Unauthorized" });
};

// Admin: Create job
app.post("/api/admin/jobs", isAdmin, async (req, res) => {
  try {
    const job = new Job(req.body);
    await job.save();
    res.json({
      success: true,
      message: "Job posted",
      jobId: job._id.toString(),
      job,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error posting job" });
  }
});

// Admin: Update job
app.put("/api/admin/jobs/:id", isAdmin, async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!job) return res.json({ success: false, message: "Job not found" });
    res.json({ success: true, message: "Job updated", job });
  } catch (err) {
    res.json({ success: false, message: "Error updating job" });
  }
});

// Admin: Delete job
app.delete("/api/admin/jobs/:id", isAdmin, async (req, res) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);
    if (!job) return res.json({ success: false, message: "Job not found" });
    res.json({ success: true, message: "Job deleted" });
  } catch (err) {
    res.json({ success: false, message: "Error deleting job" });
  }
});

// Admin: Get all applications
app.get("/api/admin/applications", isAdmin, async (req, res) => {
  try {
    const apps = await Application.find().populate("jobId", "title");
    res.json({ success: true, data: apps });
  } catch (err) {
    res.json({ success: false, message: "Error fetching applications" });
  }
});

// Admin: Update application status (reject = delete)
app.put("/api/admin/applications/:id", isAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    if (!status)
      return res
        .status(400)
        .json({ success: false, message: "Status required" });

    let result;

    if (status === "rejected") {
      result = await Application.findByIdAndDelete(req.params.id);
      if (!result)
        return res
          .status(404)
          .json({ success: false, message: "Application not found" });
      return res.json({
        success: true,
        message: "Application rejected and deleted",
      });
    } else {
      result = await Application.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true },
      );
      if (!result)
        return res
          .status(404)
          .json({ success: false, message: "Application not found" });
      return res.json({
        success: true,
        message: "Status updated",
        data: result,
      });
    }
  } catch (err) {
    console.error("Application update error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
});
