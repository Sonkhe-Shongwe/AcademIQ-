CREATE TABLE task_dependency(
 workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT,
 predecessor_id TEXT NOT NULL,
 successor_id TEXT NOT NULL,
 PRIMARY KEY(predecessor_id,successor_id),
 CHECK(predecessor_id<>successor_id),
 FOREIGN KEY(predecessor_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(successor_id,workspace_id) REFERENCES task(id,workspace_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX dependency_workspace_predecessor ON task_dependency(workspace_id,predecessor_id,successor_id);
CREATE INDEX dependency_workspace_successor ON task_dependency(workspace_id,successor_id,predecessor_id);