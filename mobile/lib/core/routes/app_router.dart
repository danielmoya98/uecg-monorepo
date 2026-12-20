import '../../features/dashboard/data/models/schedule_slot_model.dart';
import '../../features/school_route/presentation/screens/school_route_screen.dart';
import '../../features/school_route/presentation/widgets/go_to_school_card.dart';
import 'package:go_router/go_router.dart';
import 'app_transitions.dart';
import '../../features/key_moments/presentation/key_moments_gate.dart';
import '../../features/onboarding/presentation/screens/splash_screen.dart';
import '../../features/onboarding/presentation/screens/onboarding_screen.dart';
import '../../features/onboarding/presentation/screens/welcome_screen.dart';
import '../../features/auth/presentation/screens/login_screen.dart';
import '../../features/auth/presentation/screens/register_screen.dart';
import '../../features/auth/presentation/screens/forgot_password_screen.dart';
import '../../features/auth/presentation/screens/setup_password_screen.dart';
import '../../features/auth/presentation/screens/web_qr_scanner_screen.dart';
import '../../features/auth/presentation/screens/student_qr_login_screen.dart';
import '../../features/dashboard/presentation/screens/student_dashboard.dart';
import '../../features/dashboard/presentation/screens/parent_dashboard.dart';
import '../../features/dashboard/presentation/screens/teacher_dashboard.dart';
import '../../features/dashboard/presentation/screens/director_dashboard.dart';
import '../../features/dashboard/presentation/screens/portero_dashboard.dart';
import '../../features/dashboard/presentation/screens/web_only_screen.dart';
import '../../features/dashboard/presentation/screens/qr_attendance_screen.dart';
import '../../features/dashboard/presentation/screens/manual_attendance_screen.dart';
import '../../features/dashboard/data/models/teacher_course_model.dart';
import '../../features/dashboard/presentation/screens/course_detail_screen.dart';
import '../../features/dashboard/presentation/screens/extension_requests_screen.dart';

class AppRouter {
  static final GoRouter router = GoRouter(
    initialLocation: '/',
    routes: [
      GoRoute(path: '/', pageBuilder: (context, state) => appPage(state, const SplashScreen())),
      GoRoute(path: '/onboarding', pageBuilder: (context, state) => appPage(state, const OnboardingScreen())),
      GoRoute(path: '/welcome', pageBuilder: (context, state) => appPage(state, const WelcomeScreen())),
      GoRoute(path: '/login', pageBuilder: (context, state) => appPage(state, const LoginScreen())),
      GoRoute(
        path: '/student-qr-login',
        pageBuilder: (context, state) => appPage(state, const StudentQrLoginScreen()),
      ),
      GoRoute(path: '/register', pageBuilder: (context, state) => appPage(state, const RegisterScreen())),
      GoRoute(
        path: '/setup-password',
        pageBuilder: (context, state) => appPage(
          state,
          SetupPasswordScreen(setupToken: (state.extra as String?) ?? ''),
        ),
      ),
      GoRoute(
        path: '/forgot-password',
        pageBuilder: (context, state) => appPage(
          state,
          const ForgotPasswordScreen(),
        ),
      ),

      GoRoute(path: '/dashboard/student', pageBuilder: (context, state) => appPage(state, const KeyMomentsGate(child: StudentDashboard()))),
      GoRoute(path: '/dashboard/parent', pageBuilder: (context, state) => appPage(state, const KeyMomentsGate(child: ParentDashboard()))),
      GoRoute(path: '/dashboard/teacher', pageBuilder: (context, state) => appPage(state, const KeyMomentsGate(child: TeacherDashboard()))),
      GoRoute(path: '/dashboard/portero', pageBuilder: (context, state) => appPage(state, const PorteroDashboard())),
      GoRoute(path: '/dashboard/director', pageBuilder: (context, state) => appPage(state, const KeyMomentsGate(child: DirectorDashboard()))),
      GoRoute(path: '/dashboard/web-only', pageBuilder: (context, state) => appPage(state, const WebOnlyScreen())),
      GoRoute(
        path: '/attendance/qr',
        pageBuilder: (context, state) {
          final extra = state.extra as Map<String, dynamic>?;
          return appPage(
            state,
            QRAttendanceScreen(
              classPeriodId: extra?['classPeriodId'] as String?,
              classPeriodIds: (extra?['classPeriodIds'] as List<dynamic>?)
                  ?.map((e) => e.toString())
                  .toList(),
              courseTitle: extra?['courseTitle'] as String?,
              classroomId: extra?['classroomId'] as String?,
              teacherAssignmentId: extra?['teacherAssignmentId'] as String?,
            ),
          );
        },
      ),
      GoRoute(
        path: '/attendance/manual',
        pageBuilder: (context, state) {
          final extra = state.extra as Map<String, dynamic>?;
          return appPage(
            state,
            ManualAttendanceScreen(
              classroomId: extra?['classroomId'] as String?,
              classPeriodId: extra?['classPeriodId'] as String?,
              classPeriodIds: (extra?['classPeriodIds'] as List<dynamic>?)
                  ?.map((e) => e.toString())
                  .toList(),
              courseTitle: extra?['courseTitle'] as String?,
              date: extra?['date'] as String?,
              teacherAssignmentId: extra?['teacherAssignmentId'] as String?,
            ),
          );
        },
      ),
      GoRoute(path: GoToSchoolCard.path, pageBuilder: (context, state) => appPage(
          state,
          SchoolRouteScreen(todaySlots: state.extra is List<ScheduleSlotModel> ? state.extra as List<ScheduleSlotModel> : const []),
        )),
      GoRoute(path: '/scanner/web-login', pageBuilder: (context, state) => appPage(state, const WebQrScannerScreen())),
      GoRoute(
        path: '/teacher/extensions',
        pageBuilder: (context, state) => appPage(state, const ExtensionRequestsScreen()),
      ),
      GoRoute(
        path: '/course-detail',
        pageBuilder: (context, state) => appPage(
          state,
          CourseDetailScreen(course: state.extra is TeacherCourseModel ? state.extra as TeacherCourseModel : null),
        ),
      ),
    ],
  );
}