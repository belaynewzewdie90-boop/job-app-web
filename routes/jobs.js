const express = require("express");
const router = express.Router();
const Job = require("../models/Job");

// Middleware to check admin
const isAdmin = (req, res, next) => {
  if (req.session.adminId) {
    next();
  } else {
    res.status(401).json({ message: "Unauthorized" });
  }
};

// Get all jobs (public)
router.get("/", async (req, res) => {
  try {
    const jobs = await Job.find();
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ message: "Error fetching jobs" });
  }
});

// Get single job (public)
router.get("/:id", async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.json(job);
  } catch (err) {
    res.status(500).json({ message: "Error fetching job" });
  }
});

// Post new job (admin only)
router.post("/", isAdmin, async (req, res) => {
  try {
    const job = new Job(req.body);
    await job.save();
    res.json({ message: "Job posted", job });
  } catch (err) {
    res.status(500).json({ message: "Error posting job" });
  }
});

// Edit job (admin only)
router.put("/:id", isAdmin, async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.json({ message: "Job updated", job });
  } catch (err) {
    res.status(500).json({ message: "Error updating job" });
  }
});

// Delete job (admin only)
router.delete("/:id", isAdmin, async (req, res) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.json({ message: "Job deleted" });
  } catch (err) {
    res.status(500).json({ message: "Error deleting job" });
  }
});

module.exports = router;
