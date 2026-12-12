WITH candidates AS (
 SELECT 'TASK' AS kind,t.id,t.title,t.target_json AS due,NULL AS personal,NULL AS submission,t.priority,t.remaining_minutes
 FROM task t WHERE t.workspace_id='p2-fx09' AND t.state='OPEN'
 UNION ALL
 SELECT 'ASSESSMENT',a.id,r.title,r.official_time_json,p.value_json,s.state,'NORMAL',NULL
 FROM assessment a
 JOIN assessment_revision r ON r.assessment_id=a.id AND r.workspace_id=a.workspace_id AND r.module_id=a.module_id
 JOIN assessment_status_event s ON s.assessment_id=a.id AND s.workspace_id=a.workspace_id AND s.module_id=a.module_id
 LEFT JOIN personal_target p ON p.assessment_id=a.id AND p.workspace_id=a.workspace_id
 WHERE a.workspace_id='p2-fx09' AND a.archived=0 AND s.state='PENDING'
 AND r.revision_no=(SELECT max(revision_no) FROM assessment_revision WHERE assessment_id=a.id AND workspace_id=a.workspace_id)
 AND s.seq=(SELECT max(seq) FROM assessment_status_event WHERE assessment_id=a.id AND workspace_id=a.workspace_id)
), typed AS (
 SELECT *,json_extract(due,'$.kind') AS precision,json_extract(due,'$.date') AS due_date,
 json_extract(personal,'$.kind') AS personal_precision,json_extract(personal,'$.date') AS personal_date
 FROM candidates
), classified AS (
 SELECT *,CASE
 WHEN precision='UNKNOWN' THEN 'FOLLOW_UP'
 WHEN precision='DATE_ONLY' AND due_date < ?1 THEN 'OVERDUE'
 WHEN precision='DATE_ONLY' AND due_date = ?1 THEN 'TODAY'
 WHEN precision='DATE_ONLY' AND due_date > ?1 THEN 'UPCOMING'
 ELSE 'INVALID' END AS bucket
 FROM typed
)
SELECT kind,id,title,precision,due_date,personal_precision,personal_date,submission,priority,remaining_minutes,bucket
FROM classified
ORDER BY CASE bucket WHEN 'OVERDUE' THEN 0 WHEN 'TODAY' THEN 1 WHEN 'UPCOMING' THEN 2 WHEN 'FOLLOW_UP' THEN 3 ELSE 4 END,
 due_date,CASE priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'NORMAL' THEN 2 WHEN 'LOW' THEN 3 ELSE 4 END,kind,id