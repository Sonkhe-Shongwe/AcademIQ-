CREATE INDEX domain_event_command ON domain_event(workspace_id,command_id);
CREATE INDEX custody_workspace ON custody_operation(workspace_id);