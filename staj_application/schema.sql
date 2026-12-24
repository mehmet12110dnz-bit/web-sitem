    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'company', 'commission', 'tso', 'admin')),
      name TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      student_no TEXT NOT NULL,
      department TEXT NOT NULL,
      program TEXT NOT NULL,
      class_year INTEGER NOT NULL DEFAULT 2,
      gpa REAL NOT NULL DEFAULT 0,
      phone TEXT,
      skills TEXT NOT NULL DEFAULT '[]',
      languages TEXT NOT NULL DEFAULT '[]',
      certificates TEXT NOT NULL DEFAULT '[]',
      interests TEXT NOT NULL DEFAULT '[]',
      about TEXT,
      linkedin TEXT,
      kvkk_consent INTEGER NOT NULL DEFAULT 0,
      profile_completion INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sector TEXT NOT NULL,
      registry_no TEXT NOT NULL,
      tax_no TEXT,
      size TEXT NOT NULL DEFAULT 'KÃ¼Ã§Ã¼k Ã–lÃ§ekli',
      district TEXT NOT NULL DEFAULT 'Devrek',
      address TEXT,
      contact_name TEXT NOT NULL,
      phone TEXT,
      website TEXT,
      about TEXT,
      verified TEXT NOT NULL DEFAULT 'beklemede' CHECK (verified IN ('beklemede', 'onaylandi', 'reddedildi')),
      verified_at TEXT,
      reject_reason TEXT,
      logo_color TEXT NOT NULL DEFAULT '#0f766e'
    );

    CREATE TABLE IF NOT EXISTS postings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      description TEXT NOT NULL,
      requirements TEXT,
      quota INTEGER NOT NULL DEFAULT 1,
      period TEXT NOT NULL,
      skills TEXT NOT NULL DEFAULT '[]',
      benefits TEXT NOT NULL DEFAULT '[]',
      wage TEXT,
      deadline TEXT,
      apply_start TEXT,
      work_mode TEXT NOT NULL DEFAULT 'ofis',
      status TEXT NOT NULL DEFAULT 'onay_bekliyor'
        CHECK (status IN ('taslak', 'onay_bekliyor', 'yayinda', 'reddedildi', 'kapandi')),
      commission_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      approved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      posting_id INTEGER NOT NULL REFERENCES postings(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      cover_letter TEXT NOT NULL DEFAULT '',
      cv_filename TEXT,
      cv_path TEXT,
      status TEXT NOT NULL DEFAULT 'gonderildi'
        CHECK (status IN ('gonderildi', 'inceleniyor', 'mulakat', 'teklif', 'kabul', 'reddedildi', 'geri_cekildi')),
      company_note TEXT,
      interview_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (posting_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS placements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      posting_id INTEGER NOT NULL REFERENCES postings(id) ON DELETE CASCADE,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      advisor TEXT,
      start_date TEXT,
      end_date TEXT,
      work_days INTEGER NOT NULL DEFAULT 30,
      status TEXT NOT NULL DEFAULT 'komisyon_bekliyor'
        CHECK (status IN ('komisyon_bekliyor', 'onaylandi', 'sgk_tamam', 'tamamlandi', 'iptal')),
      form_no TEXT,
      sgk_ref TEXT,
      sgk_date TEXT,
      commission_note TEXT,
      employed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weekly_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      placement_id INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
      week_no INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      hours INTEGER NOT NULL DEFAULT 40,
      status TEXT NOT NULL DEFAULT 'gonderildi'
        CHECK (status IN ('gonderildi', 'onaylandi', 'revizyon')),
      advisor_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (placement_id, week_no)
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      placement_id INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
      evaluator TEXT NOT NULL CHECK (evaluator IN ('isletme', 'danisman')),
      punctuality INTEGER NOT NULL DEFAULT 0,
      quality INTEGER NOT NULL DEFAULT 0,
      learning INTEGER NOT NULL DEFAULT 0,
      communication INTEGER NOT NULL DEFAULT 0,
      comment TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (placement_id, evaluator)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contract_acceptances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contract_id INTEGER NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
      accepted_at TEXT NOT NULL DEFAULT (datetime('now')),
      ip_address TEXT,
      user_agent TEXT
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      audience TEXT NOT NULL CHECK (audience IN ('all', 'student', 'company', 'commission', 'tso', 'user')),
      target_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_applications_student ON applications(student_id);
    CREATE INDEX IF NOT EXISTS idx_applications_posting ON applications(posting_id);
    CREATE INDEX IF NOT EXISTS idx_postings_company ON postings(company_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
