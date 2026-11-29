-- =============================================================================
-- DIAGRAMA ENTIDAD-RELACIÓN (ERD) - UNIDAD EDUCATIVA COLEGIO CHE GUEVARA (UECG)
-- Monorepo Database Schema (38 tablas, 75 relaciones de integridad referencial)
-- 
-- INSTRUCCIONES PARA IMPORTAR EN DRAW.IO:
-- 1. Abre https://app.diagrams.net/ (o la aplicación de escritorio Draw.io).
-- 2. En el menú superior, haz clic en '+' (Insertar) > 'Avanzado' (Advanced) > 'SQL...'.
-- 3. Copia y pega TODO este archivo SQL en la ventana emergente.
-- 4. Haz clic en 'Insertar' ('Insert').
-- Draw.io generará automáticamente todas las tablas, columnas, PKs y líneas de relación FK.
-- =============================================================================

-- -------------------------------------------------------------
-- Tabla: roles (Role)
-- -------------------------------------------------------------
CREATE TABLE roles (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL UNIQUE,
    description VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: permissions (Permission)
-- -------------------------------------------------------------
CREATE TABLE permissions (
    id VARCHAR(36) NOT NULL,
    action VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: role_permissions (RolePermission)
-- -------------------------------------------------------------
CREATE TABLE role_permissions (
    role_id VARCHAR(255) NOT NULL,
    permission_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (permission_id) REFERENCES permissions(id)
);

-- -------------------------------------------------------------
-- Tabla: users (User)
-- -------------------------------------------------------------
CREATE TABLE users (
    id VARCHAR(36) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) /* ENUM: UserStatus */ NOT NULL,
    requires_password_change BOOLEAN NOT NULL,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    ci VARCHAR(255),
    ci_hash VARCHAR(255) UNIQUE,
    phone VARCHAR(255),
    address VARCHAR(255),
    specialty VARCHAR(255),
    institution_id VARCHAR(255),
    guardian_id VARCHAR(255) UNIQUE,
    student_id VARCHAR(255) UNIQUE,
    recovery_email VARCHAR(255),
    reset_code VARCHAR(255),
    reset_code_expires_at TIMESTAMP,
    failed_login_attempts INTEGER NOT NULL,
    lockout_until TIMESTAMP,
    PRIMARY KEY (id),
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id),
    FOREIGN KEY (guardian_id) REFERENCES Guardian(id),
    FOREIGN KEY (student_id) REFERENCES Student(id)
);

-- -------------------------------------------------------------
-- Tabla: user_sessions (UserSession)
-- -------------------------------------------------------------
CREATE TABLE user_sessions (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    device_type VARCHAR(255) NOT NULL,
    device_name VARCHAR(255),
    hashed_refresh_token VARCHAR(255) NOT NULL,
    ip_address VARCHAR(255),
    user_agent VARCHAR(255),
    fcm_token VARCHAR(255),
    last_active_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: institutions (Institution)
-- -------------------------------------------------------------
CREATE TABLE institutions (
    id VARCHAR(36) NOT NULL,
    rue_code VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    dependency_type VARCHAR(50) /* ENUM: DependencyType */ NOT NULL,
    department VARCHAR(50) /* ENUM: Department */ NOT NULL,
    municipality VARCHAR(255) NOT NULL,
    district VARCHAR(255) NOT NULL,
    address VARCHAR(255) NOT NULL,
    phone VARCHAR(255),
    email VARCHAR(255),
    founded_year INTEGER,
    motto VARCHAR(255),
    logo_url VARCHAR(255),
    seal_url VARCHAR(255),
    shifts VARCHAR(50) /* ENUM: Shift */ NOT NULL,
    levels VARCHAR(50) /* ENUM: EducationLevel */ NOT NULL,
    director_id VARCHAR(255) UNIQUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    scheduling_mode VARCHAR(50) /* ENUM: SchedulingMode */ NOT NULL,
    enable_digital_updates BOOLEAN NOT NULL,
    max_rude_updates_per_year INTEGER NOT NULL,
    active_notification_channels VARCHAR(50) /* ENUM: NotificationChannel */ NOT NULL,
    enable_qr_attendance BOOLEAN NOT NULL,
    enable_biometric_attendance BOOLEAN NOT NULL,
    late_tolerance_minutes INTEGER NOT NULL,
    absent_tolerance_minutes INTEGER NOT NULL,
    notification_frequency VARCHAR(50) /* ENUM: NotificationFrequency */ NOT NULL,
    winter_schedule_enabled BOOLEAN NOT NULL,
    winter_schedule_delay_minutes INTEGER NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (director_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: academic_years (AcademicYear)
-- -------------------------------------------------------------
CREATE TABLE academic_years (
    id VARCHAR(36) NOT NULL,
    year INTEGER NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    status VARCHAR(50) /* ENUM: AcademicStatus */ NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: subjects (Subject)
-- -------------------------------------------------------------
CREATE TABLE subjects (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(255),
    level VARCHAR(50) /* ENUM: EducationLevel */ NOT NULL,
    area VARCHAR(255),
    requires_special_space BOOLEAN NOT NULL,
    allowed_space_type VARCHAR(50) /* ENUM: SpaceType */,
    is_active BOOLEAN NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: classrooms (Classroom)
-- -------------------------------------------------------------
CREATE TABLE classrooms (
    id VARCHAR(36) NOT NULL,
    academic_year_id VARCHAR(255) NOT NULL,
    level VARCHAR(50) /* ENUM: EducationLevel */ NOT NULL,
    shift VARCHAR(50) /* ENUM: Shift */ NOT NULL,
    grade VARCHAR(50) /* ENUM: SchoolGrade */ NOT NULL,
    section VARCHAR(255) NOT NULL,
    capacity INTEGER NOT NULL,
    advisor_id VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    base_room_id VARCHAR(255),
    PRIMARY KEY (id),
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
    FOREIGN KEY (advisor_id) REFERENCES users(id),
    FOREIGN KEY (base_room_id) REFERENCES physical_spaces(id)
);

-- -------------------------------------------------------------
-- Tabla: teacher_assignments (TeacherAssignment)
-- -------------------------------------------------------------
CREATE TABLE teacher_assignments (
    id VARCHAR(36) NOT NULL,
    classroom_id VARCHAR(255) NOT NULL,
    subject_id VARCHAR(255) NOT NULL,
    teacher_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (classroom_id) REFERENCES classrooms(id),
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: class_periods (ClassPeriod)
-- -------------------------------------------------------------
CREATE TABLE class_periods (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    startTime VARCHAR(255) NOT NULL,
    endTime VARCHAR(255) NOT NULL,
    shift VARCHAR(50) /* ENUM: Shift */ NOT NULL,
    isBreak BOOLEAN NOT NULL,
    order INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: schedule_slots (ScheduleSlot)
-- -------------------------------------------------------------
CREATE TABLE schedule_slots (
    id VARCHAR(36) NOT NULL,
    dayOfWeek INTEGER NOT NULL,
    class_period_id VARCHAR(255) NOT NULL,
    teacher_assignment_id VARCHAR(255) NOT NULL,
    classroom_id VARCHAR(255) NOT NULL,
    teacher_id VARCHAR(255) NOT NULL,
    physical_space_id VARCHAR(255),
    PRIMARY KEY (id),
    FOREIGN KEY (class_period_id) REFERENCES class_periods(id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id),
    FOREIGN KEY (classroom_id) REFERENCES classrooms(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id),
    FOREIGN KEY (physical_space_id) REFERENCES physical_spaces(id)
);

-- -------------------------------------------------------------
-- Tabla: Student (Student)
-- -------------------------------------------------------------
CREATE TABLE Student (
    id VARCHAR(36) NOT NULL,
    rudeCode VARCHAR(255) UNIQUE,
    documentType VARCHAR(255) NOT NULL,
    complement VARCHAR(255),
    expedition VARCHAR(255),
    ci VARCHAR(255) UNIQUE,
    ci_hash VARCHAR(255) UNIQUE,
    lastNamePaterno VARCHAR(255),
    lastNameMaterno VARCHAR(255),
    names VARCHAR(255) NOT NULL,
    gender VARCHAR(50) /* ENUM: Gender */ NOT NULL,
    birthDate TIMESTAMP NOT NULL,
    birthCountry VARCHAR(255) NOT NULL,
    birthDepartment VARCHAR(255),
    birthProvince VARCHAR(255),
    birthLocality VARCHAR(255),
    certOficialia VARCHAR(255),
    certLibro VARCHAR(255),
    certPartida VARCHAR(255),
    certFolio VARCHAR(255),
    hasDisability BOOLEAN NOT NULL,
    disabilityCode VARCHAR(255),
    disabilityType VARCHAR(255),
    disabilityDegree VARCHAR(255),
    hasAutism BOOLEAN NOT NULL,
    autismType VARCHAR(255),
    disabilityRegistry VARCHAR(255),
    disabilityOrigin VARCHAR(255),
    learningDisabilityStatus VARCHAR(255) NOT NULL,
    learningDisabilityTypes VARCHAR(255) NOT NULL,
    learningSupportLocation VARCHAR(255) NOT NULL,
    hasExtraordinaryTalent BOOLEAN NOT NULL,
    talentType VARCHAR(255),
    talentSpecifics VARCHAR(255) NOT NULL,
    talentIQ VARCHAR(255),
    talentModality VARCHAR(255) NOT NULL,
    qr_token_version INTEGER NOT NULL,
    has_active_qr BOOLEAN NOT NULL,
    allows_autonomous_departure BOOLEAN NOT NULL,
    createdAt TIMESTAMP NOT NULL,
    updatedAt TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: Enrollment (Enrollment)
-- -------------------------------------------------------------
CREATE TABLE Enrollment (
    id VARCHAR(36) NOT NULL,
    studentId VARCHAR(255) NOT NULL,
    classroomId VARCHAR(255) NOT NULL,
    academicYearId VARCHAR(255) NOT NULL,
    enrollmentType VARCHAR(50) /* ENUM: EnrollmentType */ NOT NULL,
    status VARCHAR(50) /* ENUM: EnrollmentStatus */ NOT NULL,
    date TIMESTAMP NOT NULL,
    received_documents JSONB,
    rude_update_count INTEGER NOT NULL,
    promotion_status VARCHAR(50) /* ENUM: PromotionStatus */ NOT NULL,
    promoted_classroom_id VARCHAR(255),
    promotion_date TIMESTAMP,
    promotion_notes VARCHAR(255),
    PRIMARY KEY (id),
    FOREIGN KEY (studentId) REFERENCES Student(id),
    FOREIGN KEY (classroomId) REFERENCES classrooms(id),
    FOREIGN KEY (academicYearId) REFERENCES academic_years(id)
);

-- -------------------------------------------------------------
-- Tabla: Guardian (Guardian)
-- -------------------------------------------------------------
CREATE TABLE Guardian (
    id VARCHAR(36) NOT NULL,
    complement VARCHAR(255),
    expedition VARCHAR(255),
    lastNamePaterno VARCHAR(255),
    lastNameMaterno VARCHAR(255),
    names VARCHAR(255) NOT NULL,
    occupation VARCHAR(255),
    educationLevel VARCHAR(255),
    phone VARCHAR(255),
    language VARCHAR(255),
    birthDate TIMESTAMP,
    jobTitle VARCHAR(255),
    institution VARCHAR(255),
    ci VARCHAR(255) UNIQUE,
    ci_hash VARCHAR(255) UNIQUE,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: student_guardians (StudentGuardian)
-- -------------------------------------------------------------
CREATE TABLE student_guardians (
    studentId VARCHAR(255) NOT NULL,
    guardianId VARCHAR(255) NOT NULL,
    relationship VARCHAR(255) NOT NULL,
    can_pick_up BOOLEAN NOT NULL,
    pickup_notes VARCHAR(255),
    PRIMARY KEY (studentId, guardianId),
    FOREIGN KEY (studentId) REFERENCES Student(id),
    FOREIGN KEY (guardianId) REFERENCES Guardian(id)
);

-- -------------------------------------------------------------
-- Tabla: RudeRecord (RudeRecord)
-- -------------------------------------------------------------
CREATE TABLE RudeRecord (
    id VARCHAR(36) NOT NULL,
    enrollmentId VARCHAR(255) NOT NULL UNIQUE,
    department VARCHAR(255),
    province VARCHAR(255),
    municipality VARCHAR(255),
    locality VARCHAR(255),
    zone VARCHAR(255),
    street VARCHAR(255),
    houseNumber VARCHAR(255),
    phone VARCHAR(255),
    cellphone VARCHAR(255),
    nativeLanguage VARCHAR(255),
    frequentLanguages VARCHAR(255) NOT NULL,
    culturalIdentity VARCHAR(255),
    medicalVisits VARCHAR(255),
    nearestHealthCenter BOOLEAN NOT NULL,
    healthCareLocations VARCHAR(255) NOT NULL,
    healthCenterVisits VARCHAR(255),
    healthInsurance BOOLEAN NOT NULL,
    water BOOLEAN,
    bathroom BOOLEAN,
    sewage BOOLEAN,
    electricity BOOLEAN,
    garbage BOOLEAN,
    housingType VARCHAR(255),
    internetAccess VARCHAR(255) NOT NULL,
    internetFrequency VARCHAR(255),
    didWork VARCHAR(255),
    workType VARCHAR(255),
    workShift VARCHAR(255) NOT NULL,
    workFrequency VARCHAR(255),
    gotPaid VARCHAR(255),
    workedMonths VARCHAR(255) NOT NULL,
    transportType VARCHAR(255),
    transportTime VARCHAR(255),
    abandonedLastYear BOOLEAN,
    abandonReasons VARCHAR(255) NOT NULL,
    livesWith VARCHAR(255),
    PRIMARY KEY (id),
    FOREIGN KEY (enrollmentId) REFERENCES Enrollment(id)
);

-- -------------------------------------------------------------
-- Tabla: physical_spaces (PhysicalSpace)
-- -------------------------------------------------------------
CREATE TABLE physical_spaces (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) /* ENUM: SpaceType */ NOT NULL,
    capacity INTEGER,
    building VARCHAR(255),
    floor VARCHAR(255),
    description VARCHAR(255),
    isActive BOOLEAN NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

-- -------------------------------------------------------------
-- Tabla: data_update_requests (DataUpdateRequest)
-- -------------------------------------------------------------
CREATE TABLE data_update_requests (
    id VARCHAR(36) NOT NULL,
    enrollment_id VARCHAR(255) NOT NULL,
    proposed_data JSONB NOT NULL,
    previous_snapshot JSONB,
    status VARCHAR(50) /* ENUM: UpdateRequestStatus */ NOT NULL,
    created_at TIMESTAMP NOT NULL,
    reviewed_at TIMESTAMP,
    reviewed_by_id VARCHAR(255),
    rejection_reason VARCHAR(255),
    ip_address VARCHAR(255),
    user_agent VARCHAR(255),
    PRIMARY KEY (id),
    FOREIGN KEY (enrollment_id) REFERENCES Enrollment(id),
    FOREIGN KEY (reviewed_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: attendance_records (AttendanceRecord)
-- -------------------------------------------------------------
CREATE TABLE attendance_records (
    id VARCHAR(36) NOT NULL,
    enrollment_id VARCHAR(255) NOT NULL,
    class_period_id VARCHAR(255) NOT NULL,
    date TIMESTAMP NOT NULL,
    status VARCHAR(50) /* ENUM: AttendanceStatus */ NOT NULL,
    method VARCHAR(50) /* ENUM: AttendanceMethod */ NOT NULL,
    timestamp TIMESTAMP NOT NULL,
    marked_by_id VARCHAR(255),
    teacher_assignment_id VARCHAR(255),
    justification_id VARCHAR(255),
    justification VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (enrollment_id) REFERENCES Enrollment(id),
    FOREIGN KEY (class_period_id) REFERENCES class_periods(id),
    FOREIGN KEY (marked_by_id) REFERENCES users(id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id),
    FOREIGN KEY (justification_id) REFERENCES attendance_justifications(id)
);

-- -------------------------------------------------------------
-- Tabla: attendance_justifications (AttendanceJustification)
-- -------------------------------------------------------------
CREATE TABLE attendance_justifications (
    id VARCHAR(36) NOT NULL,
    enrollment_id VARCHAR(255) NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    reason VARCHAR(255) NOT NULL,
    document_url VARCHAR(255),
    status VARCHAR(50) /* ENUM: JustificationStatus */ NOT NULL,
    approved_by_id VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (enrollment_id) REFERENCES Enrollment(id),
    FOREIGN KEY (approved_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: teacher_substitutions (TeacherSubstitution)
-- -------------------------------------------------------------
CREATE TABLE teacher_substitutions (
    id VARCHAR(36) NOT NULL,
    teacher_assignment_id VARCHAR(255) NOT NULL,
    original_teacher_id VARCHAR(255) NOT NULL,
    substitute_teacher_id VARCHAR(255) NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    reason VARCHAR(255),
    status VARCHAR(50) /* ENUM: SubstitutionStatus */ NOT NULL,
    created_by_id VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id),
    FOREIGN KEY (original_teacher_id) REFERENCES users(id),
    FOREIGN KEY (substitute_teacher_id) REFERENCES users(id),
    FOREIGN KEY (created_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: holidays (Holiday)
-- -------------------------------------------------------------
CREATE TABLE holidays (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    date TIMESTAMP NOT NULL,
    academic_year_id VARCHAR(255),
    is_recurring BOOLEAN NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
);

-- -------------------------------------------------------------
-- Tabla: trimesters (Trimester)
-- -------------------------------------------------------------
CREATE TABLE trimesters (
    id VARCHAR(36) NOT NULL,
    academic_year_id VARCHAR(255) NOT NULL,
    name VARCHAR(50) /* ENUM: TrimesterName */ NOT NULL,
    order INTEGER NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    is_open BOOLEAN NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
);

-- -------------------------------------------------------------
-- Tabla: grades (Grade)
-- -------------------------------------------------------------
CREATE TABLE grades (
    id VARCHAR(36) NOT NULL,
    enrollment_id VARCHAR(255) NOT NULL,
    teacher_assignment_id VARCHAR(255) NOT NULL,
    trimester_id VARCHAR(255) NOT NULL,
    score_ser INTEGER,
    score_saber INTEGER,
    score_hacer INTEGER,
    score_auto INTEGER,
    total_score INTEGER,
    recovery_score INTEGER,
    final_score INTEGER,
    status VARCHAR(50) /* ENUM: GradeStatus */ NOT NULL,
    last_modified_by_id VARCHAR(255),
    last_modified_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (enrollment_id) REFERENCES Enrollment(id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id),
    FOREIGN KEY (trimester_id) REFERENCES trimesters(id),
    FOREIGN KEY (last_modified_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: grade_change_requests (GradeChangeRequest)
-- -------------------------------------------------------------
CREATE TABLE grade_change_requests (
    id VARCHAR(36) NOT NULL,
    grade_id VARCHAR(255) NOT NULL,
    requested_by_id VARCHAR(255) NOT NULL,
    approved_by_id VARCHAR(255),
    reason TEXT NOT NULL,
    proposed_ser INTEGER,
    proposed_saber INTEGER,
    proposed_hacer INTEGER,
    proposed_auto INTEGER,
    proposed_recovery INTEGER,
    status VARCHAR(50) /* ENUM: UpdateRequestStatus */ NOT NULL,
    resolved_at TIMESTAMP,
    rejection_reason TEXT,
    PRIMARY KEY (id),
    FOREIGN KEY (grade_id) REFERENCES grades(id)
);

-- -------------------------------------------------------------
-- Tabla: grade_audits (GradeAudit)
-- -------------------------------------------------------------
CREATE TABLE grade_audits (
    id VARCHAR(36) NOT NULL,
    grade_id VARCHAR(255) NOT NULL,
    changed_by_id VARCHAR(255) NOT NULL,
    action VARCHAR(255) NOT NULL,
    old_scores JSONB,
    new_scores JSONB NOT NULL,
    reason TEXT,
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (grade_id) REFERENCES grades(id),
    FOREIGN KEY (changed_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: continuous_assessment_items (ContinuousAssessmentItem)
-- -------------------------------------------------------------
CREATE TABLE continuous_assessment_items (
    id VARCHAR(36) NOT NULL,
    teacher_assignment_id VARCHAR(255) NOT NULL,
    trimester_id VARCHAR(255) NOT NULL,
    dimension VARCHAR(50) /* ENUM: AssessmentDimension */ NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    max_score INTEGER NOT NULL,
    activity_date TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id),
    FOREIGN KEY (trimester_id) REFERENCES trimesters(id)
);

-- -------------------------------------------------------------
-- Tabla: continuous_assessment_scores (ContinuousAssessmentScore)
-- -------------------------------------------------------------
CREATE TABLE continuous_assessment_scores (
    id VARCHAR(36) NOT NULL,
    item_id VARCHAR(255) NOT NULL,
    enrollment_id VARCHAR(255) NOT NULL,
    score DOUBLE PRECISION NOT NULL,
    notes VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (item_id) REFERENCES continuous_assessment_items(id),
    FOREIGN KEY (enrollment_id) REFERENCES Enrollment(id)
);

-- -------------------------------------------------------------
-- Tabla: grade_submission_extensions (GradeSubmissionExtension)
-- -------------------------------------------------------------
CREATE TABLE grade_submission_extensions (
    id VARCHAR(36) NOT NULL,
    teacher_id VARCHAR(255) NOT NULL,
    teacher_assignment_id VARCHAR(255),
    trimester_id VARCHAR(255) NOT NULL,
    granted_by_id VARCHAR(255) NOT NULL,
    reason TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    status VARCHAR(50) /* ENUM: ExtensionStatus */ NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (teacher_id) REFERENCES users(id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id),
    FOREIGN KEY (trimester_id) REFERENCES trimesters(id),
    FOREIGN KEY (granted_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: audit_logs (AuditLog)
-- -------------------------------------------------------------
CREATE TABLE audit_logs (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(255),
    method VARCHAR(255) NOT NULL,
    route VARCHAR(255) NOT NULL,
    status_code INTEGER NOT NULL,
    ip_address VARCHAR(255),
    user_agent VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: temporary_pickup_passes (TemporaryPickupPass)
-- -------------------------------------------------------------
CREATE TABLE temporary_pickup_passes (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(255) NOT NULL,
    requested_by_guardian_id VARCHAR(255) NOT NULL,
    authorized_person_name VARCHAR(255) NOT NULL,
    authorized_person_ci VARCHAR(255) NOT NULL,
    relationship VARCHAR(255) NOT NULL,
    valid_date TIMESTAMP NOT NULL,
    valid_until TIMESTAMP NOT NULL,
    qr_token VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) /* ENUM: TemporaryPassStatus */ NOT NULL,
    notes VARCHAR(255),
    used_at TIMESTAMP,
    verified_by_id VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (student_id) REFERENCES Student(id),
    FOREIGN KEY (requested_by_guardian_id) REFERENCES Guardian(id),
    FOREIGN KEY (verified_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: student_departures (StudentDeparture)
-- -------------------------------------------------------------
CREATE TABLE student_departures (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(255) NOT NULL,
    departure_type VARCHAR(50) /* ENUM: DepartureType */ NOT NULL,
    picked_up_by_name VARCHAR(255) NOT NULL,
    picked_up_by_ci VARCHAR(255),
    relationship VARCHAR(255) NOT NULL,
    temporary_pass_id VARCHAR(255),
    verified_by_id VARCHAR(255) NOT NULL,
    timestamp TIMESTAMP NOT NULL,
    notes VARCHAR(255),
    cross_notified_count INTEGER NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (student_id) REFERENCES Student(id),
    FOREIGN KEY (temporary_pass_id) REFERENCES temporary_pickup_passes(id),
    FOREIGN KEY (verified_by_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: hallway_check_logs (HallwayCheckLog)
-- -------------------------------------------------------------
CREATE TABLE hallway_check_logs (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(255) NOT NULL,
    inspector_id VARCHAR(255) NOT NULL,
    expected_subject VARCHAR(255),
    expected_teacher VARCHAR(255),
    classroom_name VARCHAR(255),
    has_hallway_pass BOOLEAN NOT NULL,
    reason VARCHAR(255),
    timestamp TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (student_id) REFERENCES Student(id),
    FOREIGN KEY (inspector_id) REFERENCES users(id)
);

-- -------------------------------------------------------------
-- Tabla: disciplinary_records (DisciplinaryRecord)
-- -------------------------------------------------------------
CREATE TABLE disciplinary_records (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(255) NOT NULL,
    reported_by_id VARCHAR(255) NOT NULL,
    academic_year_id VARCHAR(255) NOT NULL,
    fault_type VARCHAR(50) /* ENUM: DisciplinaryFaultType */ NOT NULL,
    title VARCHAR(255) NOT NULL,
    description VARCHAR(255) NOT NULL,
    location VARCHAR(255),
    incident_date TIMESTAMP NOT NULL,
    sanction VARCHAR(255),
    sanction_status VARCHAR(50) /* ENUM: DisciplinarySanctionStatus */ NOT NULL,
    witnesses VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (student_id) REFERENCES Student(id),
    FOREIGN KEY (reported_by_id) REFERENCES users(id),
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
);

-- -------------------------------------------------------------
-- Tabla: parent_citations (ParentCitation)
-- -------------------------------------------------------------
CREATE TABLE parent_citations (
    id VARCHAR(36) NOT NULL,
    citation_number VARCHAR(255) NOT NULL UNIQUE,
    student_id VARCHAR(255) NOT NULL,
    guardian_id VARCHAR(255),
    issued_by_id VARCHAR(255) NOT NULL,
    disciplinary_record_id VARCHAR(255),
    reason VARCHAR(50) /* ENUM: CitationReason */ NOT NULL,
    title VARCHAR(255) NOT NULL,
    description VARCHAR(255) NOT NULL,
    scheduled_date TIMESTAMP NOT NULL,
    location VARCHAR(255) NOT NULL,
    status VARCHAR(50) /* ENUM: CitationStatus */ NOT NULL,
    parent_confirmed_at TIMESTAMP,
    parent_response_notes VARCHAR(255),
    attendance_minutes VARCHAR(255),
    attended_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (student_id) REFERENCES Student(id),
    FOREIGN KEY (guardian_id) REFERENCES Guardian(id),
    FOREIGN KEY (issued_by_id) REFERENCES users(id),
    FOREIGN KEY (disciplinary_record_id) REFERENCES disciplinary_records(id)
);

-- -------------------------------------------------------------
-- Tabla: annual_subject_summaries (AnnualSubjectSummary)
-- -------------------------------------------------------------
CREATE TABLE annual_subject_summaries (
    id VARCHAR(36) NOT NULL,
    enrollment_id VARCHAR(255) NOT NULL,
    subject_id VARCHAR(255) NOT NULL,
    teacher_assignment_id VARCHAR(255),
    t1_final_score INTEGER,
    t2_final_score INTEGER,
    t3_final_score INTEGER,
    annual_average INTEGER,
    needs_december_exam BOOLEAN NOT NULL,
    december_exam_score INTEGER,
    final_annual_score INTEGER,
    is_approved BOOLEAN NOT NULL,
    registered_by_id VARCHAR(255),
    notes VARCHAR(255),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (enrollment_id) REFERENCES Enrollment(id),
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (teacher_assignment_id) REFERENCES teacher_assignments(id)
);

-- -------------------------------------------------------------
-- Tabla: notifications (Notification)
-- -------------------------------------------------------------
CREATE TABLE notifications (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    type VARCHAR(50) /* ENUM: SystemNotificationType */ NOT NULL,
    title VARCHAR(255) NOT NULL,
    message VARCHAR(255) NOT NULL,
    link VARCHAR(255),
    read BOOLEAN NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

