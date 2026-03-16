import fetch from "node-fetch";

const API_URL = "http://localhost:3000";

async function request(method, path, body = null, token = null) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null
  });
  return res.json();
}

async function main() {
  try {
    console.log("=== 1. Create Tenant ===");
    const tenant = await request("POST", "/tenants", { name: "Mega Tenant" });
    console.log("Tenant:", tenant);
    const tenantId = tenant.id;

    console.log("\n=== 2. Register Users ===");
    const usersData = [
      { email: "owner@test.com", password: "123456", name: "Owner User", role: "Owner" },
      { email: "admin@test.com", password: "123456", name: "Admin User", role: "Admin" },
      { email: "member@test.com", password: "123456", name: "Member User", role: "Member" }
    ];

    const users = {};
    for (const u of usersData) {
      const res = await request("POST", "/auth/register", { tenant_id: tenantId, ...u });
      users[u.role] = { ...u, id: res.id };
      console.log(`Registered ${u.role}:`, res);
    }

    console.log("\n=== 3. Log in Users ===");
    for (const role of Object.keys(users)) {
      const u = users[role];
      const loginRes = await request("POST", "/auth/login", { tenant_id: tenantId, email: u.email, password: u.password });
      u.token = loginRes.token;
      console.log(`Logged in ${role}:`, loginRes);
    }

    console.log("\n=== 4. Create Tasks as Owner ===");
    const ownerToken = users["Owner"].token;
    const taskRes1 = await request("POST", "/tasks", { title: "Owner Task", description: "Task created by Owner" }, ownerToken);
    const taskRes2 = await request("POST", "/tasks", { title: "Another Owner Task" }, ownerToken);
    console.log("Tasks created by Owner:", taskRes1, taskRes2);

    console.log("\n=== 5. Send Email as Owner ===");
    const sendEmailRes = await request(
      "POST",
      "/emails/send",
      {
        from: "owner@test.com",
        to: "admin@test.com",
        subject: "Test Email from Owner",
        body: "This is a test email sent by the Owner.",
        attachments: [] // Optional: can add {filename, content} objects
      },
      ownerToken
    );
    console.log("Send Email Response:", sendEmailRes);

    console.log("\n=== 6. Fetch Emails as Admin ===");
    const fetchEmailRes = await request(
      "POST",
      "/emails/fetch",
      {
        imapConfig: {
          user: "admin@test.com",
          password: "123456",
          host: "imap.example.com", // replace with real IMAP host
          port: 993,
          tls: true
        }
      },
      users["Admin"].token
    );
    console.log("Fetch Emails Response:", fetchEmailRes);

    console.log("\n=== 7. List Tasks for Each User ===");
    for (const role of Object.keys(users)) {
      const u = users[role];
      const tasks = await request("GET", "/tasks", null, u.token);
      console.log(`${role} sees tasks:`, tasks.tasks.map(t => ({ id: t.id, title: t.title, status: t.status })));
    }

    console.log("\n=== 8. Update Tasks as Admin ===");
    const adminToken = users["Admin"].token;
    const taskToUpdate = taskRes1.task.id;
    const updatedTask = await request("PUT", `/tasks/${taskToUpdate}`, { status: "done", priority: 1 }, adminToken);
    console.log("Admin updated task:", updatedTask);

    console.log("\n=== 9. Verify Updates for Each User ===");
    for (const role of Object.keys(users)) {
      const u = users[role];
      const tasks = await request("GET", "/tasks", null, u.token);
      console.log(`${role} sees tasks after update:`, tasks.tasks.map(t => ({ id: t.id, title: t.title, status: t.status, priority: t.priority })));
    }

    console.log("\n=== 10. Outbox Verification (offline queue simulation) ===");
    console.log("Check the database outbox table to verify tasks and emails are enqueued automatically.");
    console.log("Full simulation complete ✅");

  } catch (err) {
    console.error("Error:", err);
  }
}

main();
