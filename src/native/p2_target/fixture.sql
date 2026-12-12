-- Fixed synthetic UTC fixture. Seed only an empty verified v12 FX-09 store inside a trusted transaction.
INSERT INTO workspace VALUES('p2-fx09','Synthetic daily overview','UTC',1);
INSERT INTO programme VALUES('P2','p2-fx09','Synthetic Computing',NULL,NULL,0,1);
INSERT INTO academic_period VALUES('Year','p2-fx09','P2','Year',NULL,NULL,NULL,0,1);
INSERT INTO module_instance VALUES('M2','p2-fx09','P2','CS201','Synthetic module',NULL,NULL,NULL,0,0,1);
INSERT INTO module_period VALUES('M2','Year','P2','p2-fx09',1);
INSERT INTO assessment VALUES('A1','p2-fx09','M2',1,0);
INSERT INTO assessment_revision VALUES('A1',1,'M2','p2-fx09','Unknown assessment','Assignment',NULL,'{"kind":"UNKNOWN","original":null}',NULL,'MANUAL',NULL,NULL,1801562400000);
INSERT INTO assessment_status_event VALUES('A1',1,'p2-fx09','PENDING',1801562400000,NULL,'M2');
INSERT INTO personal_target VALUES('A1','p2-fx09','{"kind":"DATE_ONLY","date":"2027-02-01","original":null}',1);
INSERT INTO task VALUES('past','p2-fx09','M2',NULL,NULL,NULL,'Past task',30,'HIGH','OPEN','{"kind":"DATE_ONLY","date":"2027-02-01","original":null}',0,1);
INSERT INTO task VALUES('today','p2-fx09','M2',NULL,NULL,NULL,'Today task',30,'NORMAL','OPEN','{"kind":"DATE_ONLY","date":"2027-02-02","original":null}',0,1);
INSERT INTO task VALUES('future','p2-fx09','M2',NULL,NULL,NULL,'Future task',30,'NORMAL','OPEN','{"kind":"DATE_ONLY","date":"2027-02-03","original":null}',0,1);
INSERT INTO task VALUES('later','p2-fx09','M2',NULL,NULL,NULL,'Later task',30,'NORMAL','OPEN','{"kind":"DATE_ONLY","date":"2027-02-04","original":null}',0,1);
INSERT INTO task VALUES('unknown','p2-fx09','M2',NULL,NULL,NULL,'Unknown task',30,'NORMAL','OPEN','{"kind":"UNKNOWN","original":null}',0,1);
INSERT INTO task VALUES('done','p2-fx09','M2','A1',NULL,NULL,'Completed task',0,'NORMAL','COMPLETED','{"kind":"DATE_ONLY","date":"2027-02-01","original":null}',0,2);
INSERT INTO task_event SELECT id,1,workspace_id,'CREATE',NULL,1801562400000,'{"state":"OPEN"}' FROM task WHERE workspace_id='p2-fx09';
INSERT INTO task_event VALUES('done',2,'p2-fx09','COMPLETE',NULL,1801562400000,'{"priorRemainingMinutes":30}');
