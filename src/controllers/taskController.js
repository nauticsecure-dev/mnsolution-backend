import { TaskModel } from "../models/taskModel.js";
import { OutboxModel } from "../models/outboxModel.js";
import { generateRecordId } from "../utils/id.js";

export const TaskController = {
  async list(req, res) {
    const tenant_id = req.user.tenant_id;
    const tasks = await TaskModel.findAll(tenant_id);
    res.json({ tasks });
  },

  async create(req, res) {
    const tenant_id = req.user.tenant_id;
    const id = generateRecordId();
    const payload = { 
      id, 
      tenant_id, 
      title: req.body.title, 
      description: req.body.description,
      project_id: req.body.project_id || null
    };
    const task = await TaskModel.create(payload);

    await OutboxModel.enqueue({
      id: generateRecordId(),
      tenant_id,
      record_type: "task",
      record_id: id,
      operation: "CREATE",
      payload: task
    });

    res.json({ task });
  },

  async update(req, res) {
    const tenant_id = req.user.tenant_id;
    const { id } = req.params;
    const changes = req.body;
    const task = await TaskModel.update(id, tenant_id, changes);

    await OutboxModel.enqueue({
      id: generateRecordId(),
      tenant_id,
      record_type: "task",
      record_id: id,
      operation: "UPDATE",
      payload: task
    });

    res.json({ task });
  }
};
