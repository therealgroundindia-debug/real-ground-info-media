import { isSupabaseConfigured, supabase } from "./supabase.js";

const notice = document.querySelector("#employee-notice");
const loginPanel = document.querySelector("#employee-login");
const dashboard = document.querySelector("#employee-dashboard");
const loginForm = document.querySelector("#employee-login-form");
const loginStatus = document.querySelector("#employee-login-status");
const employeeStatus = document.querySelector("#employee-status");
const ownRecordSection = document.querySelector("#employee-own-record");
const ownRecordContent = document.querySelector("#own-record-content");
const hrDashboard = document.querySelector("#hr-dashboard");
const recordForm = document.querySelector("#employee-record-form");
const roster = document.querySelector("#employee-roster");
let currentAccess = null;

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function showLogin() {
  loginPanel.hidden = false;
  dashboard.hidden = true;
  currentAccess = null;
}

function resetRecordForm() {
  recordForm.reset();
  recordForm.elements.id.value = "";
  document.querySelector("#delete-employee").hidden = true;
}

async function signedPhotoUrl(path) {
  if (!path) return "";
  const { data, error } = await supabase.storage
    .from("employee-photos")
    .createSignedUrl(path, 300);
  if (error) {
    console.error("Could not load employee photo:", error.message);
    return "";
  }
  return data.signedUrl;
}

async function createRecordCard(record, isHr) {
  const card = document.createElement("article");
  card.className = "employee-record-card";
  card.dataset.recordId = record.id;
  card.dataset.workEmail = record.work_email || "";
  const image = document.createElement("img");
  image.alt = "";
  image.hidden = true;
  const photoUrl = await signedPhotoUrl(record.photo_path);
  if (photoUrl) {
    image.src = photoUrl;
    image.hidden = false;
  }

  const details = document.createElement("div");
  const name = document.createElement("h3");
  name.textContent = record.full_name;
  details.append(name);

  const fields = [
    ["Serial number", record.serial_no],
    ["Designation", record.designation],
    ["Blood group", record.blood_group],
    ["Emergency contact", record.emergency_contact]
  ];
  if (isHr) {
    fields.push(["Verified work email", record.work_email || "Not assigned"]);
    fields.push(["Status", record.is_active ? "Active" : "Inactive"]);
  }
  fields.forEach(([label, value]) => {
    const line = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = `${label}: `;
    line.append(strong, document.createTextNode(value || "—"));
    details.append(line);
  });

  if (isHr) {
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit record";
    edit.addEventListener("click", () => {
      Object.entries(record).forEach(([key, value]) => {
        const field = recordForm.elements[key];
        if (!field) return;
        if (field.type === "checkbox") field.checked = Boolean(value);
        else field.value = value ?? "";
      });
      document.querySelector("#delete-employee").hidden = false;
      recordForm.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    details.append(edit);
  }

  card.append(image, details);
  return card;
}

async function loadOwnRecord(access) {
  ownRecordSection.hidden = true;
  ownRecordContent.replaceChildren();
  const { data, error } = await supabase
    .from("employee_records")
    .select("id, serial_no, full_name, designation, blood_group, emergency_contact, photo_path")
    .eq("id", access.employee_record_id)
    .maybeSingle();

  if (error) {
    console.error("Could not load employee record:", error.message);
    setStatus(employeeStatus, "Your record could not be loaded. Contact HR.", true);
    return;
  }
  if (!data) {
    setStatus(employeeStatus, "No active employee record is linked to this account. Contact HR.", true);
    return;
  }
  ownRecordContent.append(await createRecordCard(data, false));
  ownRecordSection.hidden = false;
  setStatus(employeeStatus, "");
}

async function loadRoster() {
  setStatus(employeeStatus, "Loading employee roster…");
  roster.replaceChildren();
  const { data, error } = await supabase
    .from("employee_records")
    .select("id, serial_no, full_name, designation, blood_group, emergency_contact, work_email, photo_path, is_active")
    .order("serial_no");

  if (error) {
    console.error("Could not load employee roster:", error.message);
    setStatus(employeeStatus, "The HR roster could not be loaded. Check access and try again.", true);
    return;
  }
  if (!data.length) {
    setStatus(employeeStatus, "No employee records are in the roster yet.");
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const record of data) fragment.append(await createRecordCard(record, true));
  roster.replaceChildren(fragment);
  setStatus(employeeStatus, `${data.length} employee records.`);
}

async function openDashboard(user) {
  loginPanel.hidden = true;
  dashboard.hidden = false;
  document.querySelector("#employee-email").textContent = user.email || "Employee";
  ownRecordSection.hidden = true;
  hrDashboard.hidden = true;

  const { data: access, error } = await supabase
    .from("employee_access")
    .select("access_role, employee_record_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Could not check employee access:", error.message);
    setStatus(employeeStatus, "Employee access could not be verified. Contact HR.", true);
    return;
  }

  if (!access) {
    setStatus(employeeStatus, "Linking your verified work email to your employee record…");
    const { error: claimError } = await supabase.rpc("claim_my_employee_record");
    if (claimError) {
      setStatus(employeeStatus, claimError.message, true);
      return;
    }
    return openDashboard(user);
  }

  currentAccess = access;
  if (access.access_role === "hr" || access.access_role === "admin") {
    hrDashboard.hidden = false;
    await loadRoster();
    return;
  }
  if (access.access_role === "employee" && access.employee_record_id) {
    await loadOwnRecord(access);
    return;
  }
  setStatus(employeeStatus, "This account does not have an employee role. Contact HR.", true);
}

async function signIn(event) {
  event.preventDefault();
  setStatus(loginStatus, "Signing in…");
  const values = Object.fromEntries(new FormData(loginForm).entries());
  const { data, error } = await supabase.auth.signInWithPassword({
    email: values.email,
    password: values.password
  });
  if (error) {
    setStatus(loginStatus, `Sign-in failed: ${error.message}`, true);
    return;
  }
  setStatus(loginStatus, "");
  await openDashboard(data.user);
}

async function saveEmployee(event) {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(recordForm).entries());
  const email = values.work_email.trim().toLowerCase() || null;
  const record = {
    serial_no: values.serial_no.trim(),
    full_name: values.full_name.trim(),
    designation: values.designation.trim(),
    work_email: email,
    blood_group: values.blood_group.trim(),
    emergency_contact: values.emergency_contact.trim(),
    is_active: values.is_active === "on",
    updated_at: new Date().toISOString()
  };
  if (!record.serial_no || !record.full_name) {
    setStatus(employeeStatus, "Serial number and employee name are required.", true);
    return;
  }

  const oldEmail = values.id
    ? [...roster.querySelectorAll(".employee-record-card")]
        .find((card) => card.dataset.recordId === values.id)?.dataset.workEmail?.toLowerCase() || null
    : null;
  const result = values.id
    ? await supabase.from("employee_records").update(record).eq("id", values.id)
    : await supabase.from("employee_records").insert(record);
  if (result.error) {
    setStatus(employeeStatus, `Could not save employee: ${result.error.message}`, true);
    return;
  }

  if (values.id && ((oldEmail || null) !== email || !record.is_active)) {
    const { error: unlinkError } = await supabase
      .from("employee_access")
      .delete()
      .eq("employee_record_id", values.id)
      .eq("access_role", "employee");
    if (unlinkError) {
      setStatus(employeeStatus, `Employee was saved, but login access could not be unlinked: ${unlinkError.message}`, true);
      return;
    }
  }

  resetRecordForm();
  setStatus(employeeStatus, "Employee record saved. Only the verified email holder can claim this record.");
  await loadRoster();
}

async function deleteEmployee() {
  const id = recordForm.elements.id.value;
  if (!id || !window.confirm("Delete this employee record permanently?")) return;
  const { error } = await supabase.from("employee_records").delete().eq("id", id);
  if (error) {
    setStatus(employeeStatus, `Could not delete employee: ${error.message}`, true);
    return;
  }
  resetRecordForm();
  setStatus(employeeStatus, "Employee record deleted.");
  await loadRoster();
}

async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    setStatus(employeeStatus, `Sign-out failed: ${error.message}`, true);
    return;
  }
  loginForm.reset();
  setStatus(loginStatus, "You have signed out.");
  showLogin();
}

async function initialize() {
  if (!isSupabaseConfigured) {
    notice.hidden = false;
    notice.dataset.error = "true";
    notice.textContent = "Supabase is not configured. Set the project URL and publishable key before using employee sign-in.";
    loginForm.querySelectorAll("input, button").forEach((input) => { input.disabled = true; });
    return;
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    setStatus(loginStatus, `Could not restore sign-in: ${error.message}`, true);
    return;
  }
  if (data.session?.user) await openDashboard(data.session.user);
}

loginForm.addEventListener("submit", signIn);
recordForm.addEventListener("submit", saveEmployee);
document.querySelector("#employee-sign-out").addEventListener("click", signOut);
document.querySelector("#refresh-employees").addEventListener("click", loadRoster);
document.querySelector("#new-employee").addEventListener("click", resetRecordForm);
document.querySelector("#delete-employee").addEventListener("click", deleteEmployee);
initialize();
