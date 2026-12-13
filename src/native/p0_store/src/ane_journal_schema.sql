CREATE TABLE identity(workspace TEXT PRIMARY KEY NOT NULL) STRICT;
CREATE TABLE attempt(occurrence TEXT NOT NULL,generation INTEGER NOT NULL,epoch INTEGER NOT NULL,trigger INTEGER NOT NULL,
   state TEXT NOT NULL CHECK(state IN ('ISSUED','PRESENTED','CLOSED','UNKNOWN','FAILED_NO_EFFECT','QUIESCENT')),
   PRIMARY KEY(occurrence,generation)) STRICT;
CREATE TABLE settlement(request TEXT PRIMARY KEY,occurrence TEXT NOT NULL,generation INTEGER NOT NULL,epoch INTEGER NOT NULL,trigger INTEGER NOT NULL,
   kind TEXT NOT NULL CHECK(kind IN ('STOP','REVIEW')),review TEXT,outcome TEXT NOT NULL CHECK(outcome IN ('PENDING','UNKNOWN','QUIESCENT')),
   UNIQUE(occurrence,generation,kind),FOREIGN KEY(occurrence,generation) REFERENCES attempt(occurrence,generation)) STRICT;
