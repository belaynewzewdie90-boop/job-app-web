// ===============================
// JOB VISIBILITY (NO FLICKER)
// ===============================
document.addEventListener("DOMContentLoaded", () => {
  const urlParams = new URLSearchParams(window.location.search);
  const jobId = urlParams.get("id");

  const jobs = document.querySelectorAll(".job-section");

  // Hide all first (safety)
  jobs.forEach((job) => (job.style.display = "none"));

  if (jobId === "1") {
    document.getElementById("job-1").style.display = "block";
  } else if (jobId === "2") {
    document.getElementById("job-2").style.display = "block";
  } else {
    // No ID → show all jobs
    jobs.forEach((job) => (job.style.display = "block"));
  }
});

// ===============================
// APPLY MODAL - FULLY IMPROVED
// ===============================
const applyModal = document.getElementById("applyModal");

if (applyModal) {
  applyModal.addEventListener("show.bs.modal", function () {
    const modalTitle = applyModal.querySelector(".modal-title");
    const modalBody = applyModal.querySelector(".modal-body");

    const urlParams = new URLSearchParams(window.location.search);
    const jobId = urlParams.get("id");
    const jobName =
      jobId === "1"
        ? "Frontend Developer"
        : jobId === "2"
        ? "Backend Developer"
        : "Job";

    modalTitle.textContent = `Apply for ${jobName}`;

    modalBody.innerHTML = `
      <form id="applyForm" novalidate>
        <div class="mb-3">
          <label class="form-label fw-bold">Full Name *</label>
          <input type="text" name="fullName" class="form-control form-control-lg" required />
          <div class="invalid-feedback">Minimum 3 characters.</div>
        </div>

        <div class="mb-3">
          <label class="form-label fw-bold">Email *</label>
          <input type="email" name="email" class="form-control form-control-lg" required />
          <div class="invalid-feedback">Invalid email address.</div>
        </div>

        <div class="mb-4">
          <label class="form-label fw-bold">Resume (PDF, max 5MB) *</label>
          <input type="file" name="resume" class="form-control form-control-lg" accept=".pdf" required />
          <div class="invalid-feedback">PDF only (max 5MB).</div>
        </div>

        <input type="hidden" name="jobId" value="${jobId || "general"}" />

        <button type="submit" class="btn btn-orange btn-lg w-100 fw-bold" id="submitBtn">
          <span id="submitText">Submit Application</span>
          <span id="loadingSpinner" class="spinner-border spinner-border-sm ms-2 d-none"></span>
        </button>
      </form>

      <div id="formMessage" class="mt-4 text-center"></div>
    `;

    const form = document.getElementById("applyForm");
    const submitBtn = document.getElementById("submitBtn");
    const submitText = document.getElementById("submitText");
    const loadingSpinner = document.getElementById("loadingSpinner");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      form
        .querySelectorAll(".is-invalid")
        .forEach((el) => el.classList.remove("is-invalid"));

      let valid = true;
      const fullName = form.fullName.value.trim();
      const email = form.email.value.trim();
      const resume = form.resume.files[0];

      if (fullName.length < 3) {
        form.fullName.classList.add("is-invalid");
        valid = false;
      }

      if (!/^[\w.-]+@[\w.-]+\.\w+$/.test(email)) {
        form.email.classList.add("is-invalid");
        valid = false;
      }

      if (
        !resume ||
        resume.type !== "application/pdf" ||
        resume.size > 5 * 1024 * 1024
      ) {
        form.resume.classList.add("is-invalid");
        valid = false;
      }

      if (!valid) return;

      submitText.classList.add("d-none");
      loadingSpinner.classList.remove("d-none");
      submitBtn.disabled = true;

      try {
        const res = await fetch("http://localhost:5000/api/apply", {
          method: "POST",
          body: new FormData(form),
        });

        const data = await res.json();

        if (data.success) {
          modalTitle.textContent = "Success!";
          modalBody.innerHTML = `
            <div class="text-center py-5">
              <i class="bi bi-check-circle-fill text-success" style="font-size:6rem;"></i>
              <h3 class="mt-4 fw-bold">Application Submitted</h3>
              <p class="lead text-muted">
                Thank you <strong>${fullName}</strong><br>
                Application for <strong>${jobName}</strong> received.
              </p>
              <button class="btn btn-orange btn-lg mt-4" data-bs-dismiss="modal">Close</button>
            </div>
          `;
        } else {
          document.getElementById(
            "formMessage"
          ).innerHTML = `<div class="alert alert-danger">${data.message}</div>`;
        }
      } catch {
        document.getElementById(
          "formMessage"
        ).innerHTML = `<div class="alert alert-danger">Server error</div>`;
      } finally {
        submitText.classList.remove("d-none");
        loadingSpinner.classList.add("d-none");
        submitBtn.disabled = false;
      }
    });
  });
}
