import contract from '../shared/contract.json' with { type: 'json' }

export function taskInput(body, creating) {
  const keys = Object.keys(body)
  const allowed = creating ? ['title'] : ['title', 'completed']
  if (!keys.length || keys.some((key) => !allowed.includes(key))) return null
  const changes = {}
  if (Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string') return null
    const title = body.title.trim()
    if (!title || title.length > contract.titleLimit) return null
    changes.title = title
  }
  if (Object.hasOwn(body, 'completed')) {
    if (typeof body.completed !== 'boolean') return null
    changes.completed = body.completed
  }
  return changes
}

export function tasks(Task) {
  return {
    createTask: (ownerId, id, input) => Task.create({ ...input, ownerId }),
    listTasks: (ownerId) => Task.find({ ownerId }).sort({ createdAt: -1 }),
    readTask: (ownerId, id) => Task.findOne({ _id: id, ownerId }),
    updateTask: (ownerId, id, input) =>
      Task.findOneAndUpdate(
        { _id: id, ownerId },
        { $set: input },
        { new: true, runValidators: true },
      ),
    deleteTask: (ownerId, id) => Task.findOneAndDelete({ _id: id, ownerId }),
  }
}
