// src/App.js
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { UiLangProvider } from './context/UiLangContext';
import PageTransition from './components/PageTransition';
import { RouteTitle } from './hooks/usePageTitle';
import { ToastProvider, TableLabels } from './components/shared/ui';

// Pages
import PublicHome from './pages/public/Home';
import Pricing from './pages/public/Pricing';
import PublicTopics, { TopicSample } from './pages/public/Topics';
import Demo from './pages/public/Demo';
import Audience from './pages/public/Audience';
import NotFound from './pages/public/NotFound';
import SignIn from './pages/public/SignIn';
import Legal from './pages/public/Legal';
import LearnerLogin from './pages/LearnerLogin';
import MasteryLogView from './pages/MasteryLogView';
import LearnerInvite from './pages/LearnerInvite';
import InstitutionLayout from './components/inst/InstitutionLayout';
import StaffLogin from './pages/inst/StaffLogin';
import StaffInvite from './pages/inst/StaffInvite';
import StaffWelcome from './pages/inst/StaffWelcome';
import StaffProfile from './pages/inst/StaffProfile';
import InstHome from './pages/inst/Home';
import Team from './pages/inst/Team';
import Students from './pages/inst/Students';
import AddStudents from './pages/inst/AddStudents';
import Cohorts from './pages/inst/Cohorts';
import NewCohort from './pages/inst/NewCohort';
import Cohort from './pages/inst/Cohort';
import CohortLive from './pages/inst/CohortLive';
import EvidenceReport from './pages/inst/EvidenceReport';
import Curriculum from './pages/inst/Curriculum';
import InstTopics from './pages/inst/Topics';
import Standing from './pages/inst/Standing';
import FacultyReview from './pages/inst/Review';
import { BridgeList, BridgeDetail } from './pages/inst/Bridges';
import Placements from './pages/inst/Placements';
import BoardReport from './pages/inst/BoardReport';
import LearnerLayout from './components/learn/LearnerLayout';
import LearnerHome from './pages/learn/Dashboard';
import VoiceSession from './pages/learn/Session';
import SkillRecord from './pages/learn/Record';
import JobMarket from './pages/learn/JobMarket';
import JobDetail from './pages/learn/JobDetail';
import InterviewPractice from './pages/learn/Interview';
import EmergingTopics from './pages/learn/Topics';
import LearnerProfile from './pages/learn/Profile';
import ResumeBuilder from './pages/learn/Resume';
import Welcome from './pages/learn/Welcome';
import Reviews from './pages/learn/Reviews';
import LearnerSettings from './pages/learn/Settings';
import Passport from './pages/learn/Passport';
import LearnerJobs from './pages/learn/Jobs';
import Baseline from './pages/learn/Baseline';
import SkillPage from './pages/learn/Skill';
import AttemptHistory from './pages/learn/History';
import Readiness from './pages/learn/Readiness';
import Assigned from './pages/learn/Assigned';
import DayOne from './pages/learn/DayOne';
import ApplyRole from './pages/learn/Apply';
import RequestDetail from './pages/learn/RequestDetail';
import Courses from './pages/learn/Courses';
import CoursePage from './pages/learn/Course';
import Lesson from './pages/learn/Lesson';
import { ModuleTest, ModuleProject } from './pages/learn/Module';
import JobsFlag from './components/learn/JobsFlag';
import NotificationPrefs from './pages/learn/NotificationPrefs';
import Verify from './pages/Verify';
import EmployerLogin from './pages/employer/Login';
import EmployerInvite from './pages/employer/Invite';
import EmployerLayout from './pages/employer/Layout';
import EmployerHome from './pages/employer/Home';
import EmployerCompany from './pages/employer/Company';
import EmployerTeam from './pages/employer/Team';
import EmployerApiKeys from './pages/employer/ApiKeys';
import { RoleList, RoleSearch } from './pages/employer/Roles';
import { PipelinePage, CandidatePage } from './pages/employer/Pipeline';
import { SponsorPage, CollegesPage } from './pages/employer/Insights';
import { BulkVerify, Templates, Billing } from './pages/employer/Tools';
import AdminLogin from './pages/admin/Login';
import AdminMessages from './pages/admin/Messages';
import Developers from './pages/public/Developers';
import DevAccess from './pages/public/DevAccess';
import DevJourney from './pages/public/DevJourney';
import DevBar from './components/DevBar';
import DemoBar from './components/DemoBar';
import AdminLayout from './pages/admin/Layout';
import AdminOverview from './pages/admin/Overview';
import AdminEmployers from './pages/admin/Employers';
import AdminOntology from './pages/admin/Ontology';
import AdminQuality from './pages/admin/Quality';
import AdminVoiceCheck from './pages/admin/VoiceCheck';

const LOGIN_FOR = { learner: '/learner-login', employer: '/employer/login', admin: '/admin/login' };

function ProtectedRoute({ children, requiredRole }) {
  const { token, role } = useAuth();
  if (!token) return <Navigate to={LOGIN_FOR[requiredRole] || '/login'} replace />;
  if (requiredRole && role !== requiredRole && role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function LegacyCohortRedirect() {
  const { id } = useParams();
  return <Navigate to={`/institution/cohorts/${id}`} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <UiLangProvider>
      <AuthProvider>
        <ToastProvider>
        <TableLabels />
        <BrowserRouter>
          <RouteTitle />
          <PageTransition>
            <Routes>
              <Route path="/" element={<PublicHome />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/topics" element={<PublicTopics />} />
              <Route path="/topics/sample/:lessonId" element={<TopicSample />} />
              <Route path="/learners" element={<Audience side="learners" />} />
              <Route path="/colleges" element={<Audience side="colleges" />} />
              <Route path="/employers" element={<Audience side="employers" />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/demo/:side" element={<Navigate to="/demo" replace />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/legal/:page" element={<Legal />} />
              <Route path="/developers" element={<Developers />} />
              <Route path="/dev" element={<DevAccess />} />
              <Route path="/dev/journey" element={<DevJourney />} />
              <Route path="/login" element={<StaffLogin />} />
              <Route path="/institution/invite/:token" element={<StaffInvite />} />
              <Route path="/learner-login" element={<LearnerLogin />} />
              <Route path="/learner-invite/:token" element={<LearnerInvite />} />
              <Route path="/verify" element={<Verify />} />
              <Route path="/verify/:id" element={<Verify />} />
              <Route path="/employer/login" element={<EmployerLogin />} />
              <Route path="/employer/register" element={<EmployerLogin />} />
              <Route path="/employer/invite/:token" element={<EmployerInvite />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/employer/*" element={
                <ProtectedRoute requiredRole="employer">
                  <Routes>
                    <Route element={<EmployerLayout />}>
                      <Route path="home" element={<EmployerHome />} />
                      <Route path="company" element={<EmployerCompany />} />
                      <Route path="team" element={<EmployerTeam />} />
                      <Route path="api-keys" element={<EmployerApiKeys />} />
                      <Route path="roles" element={<RoleList />} />
                      <Route path="roles/:id" element={<RoleSearch />} />
                      <Route path="pipeline" element={<PipelinePage />} />
                      <Route path="candidates/:id" element={<CandidatePage />} />
                      <Route path="sponsor" element={<SponsorPage />} />
                      <Route path="colleges" element={<CollegesPage />} />
                      <Route path="verify-bulk" element={<BulkVerify />} />
                      <Route path="templates" element={<Templates />} />
                      <Route path="billing" element={<Billing />} />
                      <Route path="*" element={<Navigate to="/employer/home" replace />} />
                    </Route>
                  </Routes>
                </ProtectedRoute>
              } />
              <Route path="/admin/*" element={
                <ProtectedRoute requiredRole="admin">
                  <Routes>
                    <Route element={<AdminLayout />}>
                      <Route path="overview" element={<AdminOverview />} />
                      <Route path="employers" element={<AdminEmployers />} />
                      <Route path="ontology" element={<AdminOntology />} />
                      <Route path="quality" element={<AdminQuality />} />
                      <Route path="voice" element={<AdminVoiceCheck />} />
                      <Route path="messages" element={<AdminMessages />} />
                      <Route path="*" element={<Navigate to="/admin/overview" replace />} />
                    </Route>
                  </Routes>
                </ProtectedRoute>
              } />

              {/* Institution (staff) routes — one dark-sidebar shell; profile
                  setup after an invite runs full screen. Old URLs redirect. */}
              <Route path="/institution/*" element={
                <ProtectedRoute requiredRole="institution">
                  <Routes>
                    <Route path="welcome" element={<StaffWelcome />} />
                    <Route element={<InstitutionLayout />}>
                      <Route path="home" element={<InstHome />} />
                      <Route path="team" element={<Team />} />
                      <Route path="students" element={<Students />} />
                      <Route path="students/add" element={<AddStudents />} />
                      <Route path="cohorts" element={<Cohorts />} />
                      <Route path="cohorts/new" element={<NewCohort />} />
                      <Route path="cohorts/:id" element={<Cohort />} />
                      <Route path="cohorts/:id/live" element={<CohortLive />} />
                      <Route path="cohorts/:id/report" element={<EvidenceReport />} />
                      <Route path="curriculum" element={<Curriculum />} />
                      <Route path="topics" element={<InstTopics />} />
                      <Route path="benchmark" element={<Standing />} />
                      <Route path="review" element={<FacultyReview />} />
                      <Route path="bridges" element={<BridgeList />} />
                      <Route path="bridges/:id" element={<BridgeDetail />} />
                      <Route path="placements" element={<Placements />} />
                      <Route path="board-report" element={<BoardReport />} />
                      <Route path="profile" element={<StaffProfile />} />
                      <Route path="mastery-log/:logId" element={<MasteryLogView />} />
                      <Route path="dashboard" element={<Navigate to="/institution/home" replace />} />
                      <Route path="upload-target" element={<Navigate to="/institution/cohorts/new" replace />} />
                      <Route path="engagement/new" element={<Navigate to="/institution/cohorts/new" replace />} />
                      <Route path="engagement/:id" element={<LegacyCohortRedirect />} />
                      <Route path="*" element={<Navigate to="/institution/home" replace />} />
                    </Route>
                  </Routes>
                </ProtectedRoute>
              } />

              {/* Learner routes — all under /learn/*, sharing the sidebar shell
                  except the voice session, which runs full screen. */}
              <Route path="/learn/*" element={
                <ProtectedRoute requiredRole="learner">
                  <Routes>
                    <Route path="session" element={<VoiceSession />} />
                    <Route element={<LearnerLayout />}>
                      <Route path="dashboard" element={<LearnerHome />} />
                      <Route path="welcome" element={<Welcome />} />
                      <Route path="record" element={<SkillRecord />} />
                      <Route path="jobs" element={<LearnerJobs />} />
                      <Route path="market" element={<JobsFlag><JobMarket /></JobsFlag>} />
                      <Route path="market/:jobId" element={<JobsFlag><JobDetail /></JobsFlag>} />
                      <Route path="market/:jobId/interview" element={<JobsFlag><InterviewPractice /></JobsFlag>} />
                      <Route path="topics" element={<JobsFlag><EmergingTopics /></JobsFlag>} />
                      <Route path="courses" element={<Courses />} />
                      <Route path="courses/:courseId" element={<CoursePage />} />
                      <Route path="lesson/:lessonId" element={<Lesson />} />
                      <Route path="modules/:moduleId/test" element={<ModuleTest />} />
                      <Route path="modules/:moduleId/project" element={<ModuleProject />} />
                      <Route path="profile" element={<LearnerProfile />} />
                      <Route path="settings" element={<LearnerSettings />} />
                      <Route path="resume" element={<ResumeBuilder />} />
                      <Route path="reviews" element={<Reviews />} />
                      <Route path="passport" element={<Passport />} />
                      <Route path="baseline" element={<Baseline />} />
                      <Route path="skill/:nodeId" element={<SkillPage />} />
                      <Route path="history" element={<AttemptHistory />} />
                      <Route path="readiness" element={<Readiness />} />
                      <Route path="assigned" element={<Assigned />} />
                      <Route path="dayone" element={<DayOne />} />
                      <Route path="apply/:roleId" element={<ApplyRole />} />
                      <Route path="requests/:id" element={<RequestDetail />} />
                      <Route path="notifications" element={<NotificationPrefs />} />
                      <Route path="*" element={<Navigate to="/learn/dashboard" replace />} />
                    </Route>
                  </Routes>
                </ProtectedRoute>
              } />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </PageTransition>
          <DevBar />
          <DemoBar />
        </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
      </UiLangProvider>
    </ThemeProvider>
  );
}
