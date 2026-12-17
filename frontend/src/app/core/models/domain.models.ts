// Types mirror the backend DTOs (enums are serialized as strings).

export type Role = 'Admin' | 'Trainer' | 'Member';
export type DayOfWeek = 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
export const WEEK_DAYS: DayOfWeek[] = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export type ProgramLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type ProgramGoal = 'Bulking' | 'Cutting' | 'Strength' | 'Beginner';
export type FitnessGoal = 'LoseWeight' | 'BuildMuscle' | 'Strength' | 'Endurance' | 'GeneralFitness';
export type Gender = 'Male' | 'Female';
export type MuscleGroup =
  | 'Chest' | 'Back' | 'Shoulders' | 'Biceps' | 'Triceps' | 'Forearms' | 'Abs'
  | 'Quads' | 'Hamstrings' | 'Glutes' | 'Calves' | 'FullBody' | 'Cardio';
export type SubscriptionStatus = 'Pending' | 'Active' | 'Expired' | 'Cancelled';
export type PaymentStatus = 'Pending' | 'Completed' | 'Failed' | 'Refunded';
export type PaymentMethod = 'Cash' | 'CreditCard' | 'BankTransfer' | 'Wallet' | 'Online';
export type BookingStatus = 'Booked' | 'Cancelled' | 'Attended' | 'NoShow';
export type MembershipState = 'None' | 'Active' | 'Pending' | 'Expired';

export const PROGRAM_GOALS: ProgramGoal[] = ['Bulking', 'Cutting', 'Strength', 'Beginner'];
export const PROGRAM_LEVELS: ProgramLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
export const FITNESS_GOALS: FitnessGoal[] = ['LoseWeight', 'BuildMuscle', 'Strength', 'Endurance', 'GeneralFitness'];
export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Abs',
  'Quads', 'Hamstrings', 'Glutes', 'Calves', 'FullBody', 'Cardio',
];
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'CreditCard', 'BankTransfer', 'Wallet', 'Online'];

// ------------------------------------------------------------------ Auth
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phoneNumber: string | null;
  profileImageUrl: string | null;
  roles: Role[];
  memberProfileId: number | null;
  trainerId: number | null;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: User;
}

// ------------------------------------------------------------------ Trainers
export interface Trainer {
  id: number;
  fullName: string;
  firstName: string;
  lastName: string;
  bio: string;
  specialty: string;
  yearsOfExperience: number;
  photoUrl: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  twitterUrl: string | null;
  youtubeUrl: string | null;
  isActive: boolean;
}

export interface TrainerClass {
  id: number;
  title: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  durationMinutes: number;
  location: string | null;
}

export interface TrainerDetail extends Trainer {
  classes: TrainerClass[];
}

export interface TrainerAdmin extends Trainer {
  userId: string;
  email: string;
  phoneNumber: string | null;
  membersCount: number;
  classesCount: number;
  createdAt: string;
}

// ------------------------------------------------------------------ Catalog
export interface MembershipPlan {
  id: number;
  name: string;
  description: string | null;
  durationInMonths: number;
  price: number;
  monthlyPrice: number;
  features: string[];
  isActive: boolean;
  isPopular: boolean;
  displayOrder: number;
}

export interface TrainingProgram {
  id: number;
  name: string;
  level: ProgramLevel;
  goal: ProgramGoal;
  description: string;
  imageUrl: string | null;
  durationWeeks: number;
  sessionsPerWeek: number;
  isActive: boolean;
}

export interface Exercise {
  id: number;
  name: string;
  muscleGroup: MuscleGroup;
  description: string | null;
  equipment: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
}

// ------------------------------------------------------------------ Classes
export interface GymClass {
  id: number;
  title: string;
  description: string | null;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  capacity: number;
  location: string | null;
  isActive: boolean;
  trainerId: number;
  trainerName: string;
  trainerPhotoUrl: string | null;
}

export interface ScheduleItem extends GymClass {
  date: string;
  bookedCount: number;
  availableSpots: number;
  isFull: boolean;
  hasStarted: boolean;
  isBookedByMe: boolean;
  myBookingId: number | null;
}

export interface ClassBooking {
  id: number;
  gymClassId: number;
  classTitle: string;
  classDate: string;
  startTime: string;
  durationMinutes: number;
  location: string | null;
  trainerName: string;
  status: BookingStatus;
  memberProfileId: number;
  memberName: string;
  memberPhone: string | null;
  createdAt: string;
  canCancel: boolean;
}

// ------------------------------------------------------------------ Content
export interface Transformation {
  id: number;
  title: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  description: string | null;
  durationWeeks: number;
  isFeatured: boolean;
  createdAt: string;
}

export interface BlogPostListItem {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  coverImageUrl: string | null;
  publishedDate: string | null;
  isPublished: boolean;
  authorName: string | null;
  createdAt: string;
}

export interface BlogPost extends BlogPostListItem {
  content: string;
  readingMinutes: number;
}

export interface Testimonial {
  id: number;
  name: string;
  role: string | null;
  content: string;
  rating: number;
  imageUrl: string | null;
  isActive: boolean;
}

export interface ContactMessageRequest {
  name: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  message: string;
}

// ------------------------------------------------------------------ Members & billing
export interface MemberDetail {
  id: number;
  userId: string;
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  profileImageUrl: string | null;
  gender: Gender | null;
  goal: FitnessGoal | null;
  assignedTrainerId: number | null;
  assignedTrainerName: string | null;
  isActive: boolean;
  joinedAt: string;
  membershipState: MembershipState;
  currentPlanName: string | null;
  subscriptionEndDate: string | null;
  heightCm: number | null;
  weightKg: number | null;
  dateOfBirth: string | null;
  age: number | null;
  bmi: number | null;
}

export interface Subscription {
  id: number;
  memberProfileId: number;
  memberName: string;
  memberEmail: string;
  memberPhone: string | null;
  membershipPlanId: number;
  planName: string;
  durationInMonths: number;
  planPrice: number;
  startDate: string;
  endDate: string;
  status: SubscriptionStatus;
  notes: string | null;
  totalPaid: number;
  createdAt: string;
  daysRemaining: number;
}

export interface MySubscriptionStatus {
  hasActiveSubscription: boolean;
  current: Subscription | null;
  upcoming: Subscription | null;
  pending: Subscription | null;
  remainingDays: number;
  totalDays: number;
  showRenewalAlert: boolean;
  renewalAlertDays: number;
}

export interface Payment {
  id: number;
  subscriptionId: number;
  memberProfileId: number;
  memberName: string;
  planName: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionReference: string | null;
  notes: string | null;
}

// ------------------------------------------------------------------ Plans
export interface WorkoutExerciseItem {
  id: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  imageUrl: string | null;
  videoUrl: string | null;
  sets: number;
  reps: string;
  restSeconds: number;
  notes: string | null;
  order: number;
}

export interface WorkoutDay {
  id: number;
  dayOfWeek: DayOfWeek;
  title: string;
  isRestDay: boolean;
  exercises: WorkoutExerciseItem[];
}

export interface WorkoutPlanSummary {
  id: number;
  title: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  memberProfileId: number;
  memberName: string;
  trainerId: number;
  trainerName: string;
  trainingDays: number;
  createdAt: string;
}

export interface WorkoutPlan extends WorkoutPlanSummary {
  notes: string | null;
  days: WorkoutDay[];
}

export interface TodayWorkout {
  date: string;
  dayOfWeek: DayOfWeek;
  hasPlan: boolean;
  workoutPlanId: number | null;
  planTitle: string | null;
  day: WorkoutDay | null;
}

export interface Meal {
  id: number;
  name: string;
  time: string | null;
  description: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  order: number;
}

export interface NutritionPlanSummary {
  id: number;
  title: string;
  dailyCalories: number | null;
  startDate: string;
  isActive: boolean;
  memberProfileId: number;
  memberName: string;
  trainerId: number;
  trainerName: string;
  mealsCount: number;
  createdAt: string;
}

export interface NutritionPlan extends NutritionPlanSummary {
  notes: string | null;
  meals: Meal[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

// ------------------------------------------------------------------ Progress
export interface ProgressEntry {
  id: number;
  memberProfileId: number;
  date: string;
  weightKg: number;
  bodyFatPercentage: number | null;
  chestCm: number | null;
  armsCm: number | null;
  waistCm: number | null;
  thighsCm: number | null;
  photoUrl: string | null;
  notes: string | null;
}

export interface ProgressOverview {
  memberProfileId: number;
  entries: ProgressEntry[];
  startWeight: number | null;
  currentWeight: number | null;
  weightChange: number | null;
  startBodyFat: number | null;
  currentBodyFat: number | null;
  bodyFatChange: number | null;
}

// ------------------------------------------------------------------ Trainer portal
export interface TrainerMember {
  memberProfileId: number;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  profileImageUrl: string | null;
  goal: FitnessGoal | null;
  hasActiveMembership: boolean;
  startWeight: number | null;
  currentWeight: number | null;
  weightChange: number | null;
  currentBodyFat: number | null;
  lastProgressDate: string | null;
  progressEntriesCount: number;
  hasActiveWorkoutPlan: boolean;
  hasActiveNutritionPlan: boolean;
}

export interface TrainerDashboard {
  assignedMembers: number;
  activeMembers: number;
  classesPerWeek: number;
  bookingsThisWeek: number;
  membersWithoutWorkoutPlan: number;
  membersWithoutNutritionPlan: number;
  upcomingClasses: ScheduleItem[];
  recentlyActiveMembers: TrainerMember[];
}

export interface ClassRoster {
  class: GymClass;
  date: string;
  bookedCount: number;
  bookings: ClassBooking[];
}
