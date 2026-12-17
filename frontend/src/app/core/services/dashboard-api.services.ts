import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { silentErrors } from '../http/http-context';
import { Lookup, PagedResult, QueryParams } from '../models/api.models';
import {
  ClassBooking, ClassRoster, Exercise, MemberDetail, MySubscriptionStatus, NutritionPlan, NutritionPlanSummary,
  Payment, PaymentMethod, ProgressEntry, ProgressOverview, ScheduleItem, Subscription, TodayWorkout,
  TrainerAdmin, TrainerDashboard, TrainerMember, WorkoutPlan, WorkoutPlanSummary,
} from '../models/domain.models';
import { ApiService } from './api.service';

export interface ProgressEntryPayload {
  date: string;
  weightKg: number;
  bodyFatPercentage?: number | null;
  chestCm?: number | null;
  armsCm?: number | null;
  waistCm?: number | null;
  thighsCm?: number | null;
  photoUrl?: string | null;
  notes?: string | null;
}

export interface UpdateMyProfilePayload {
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  profileImageUrl: string | null;
  heightCm: number | null;
  weightKg: number | null;
  goal: string | null;
  gender: string | null;
  dateOfBirth: string | null;
}

export interface WorkoutPlanPayload {
  memberProfileId: number;
  trainerId?: number | null;
  title: string;
  notes: string | null;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  days: {
    dayOfWeek: string;
    title: string;
    isRestDay: boolean;
    exercises: { exerciseId: number; sets: number; reps: string; restSeconds: number; notes: string | null; order: number }[];
  }[];
}

export interface NutritionPlanPayload {
  memberProfileId: number;
  trainerId?: number | null;
  title: string;
  notes: string | null;
  dailyCalories: number | null;
  startDate: string;
  isActive: boolean;
  meals: {
    name: string;
    time: string | null;
    description: string;
    calories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
    order: number;
  }[];
}

/** Endpoints used by the member dashboard. */
@Injectable({ providedIn: 'root' })
export class MemberApiService {
  private readonly api = inject(ApiService);

  getProfile(): Observable<MemberDetail> { return this.api.get('members/me'); }
  updateProfile(body: UpdateMyProfilePayload): Observable<MemberDetail> {
    return this.api.put('members/me', body, { context: silentErrors() });
  }

  getSubscriptionStatus(): Observable<MySubscriptionStatus> { return this.api.get('subscriptions/me'); }
  getSubscriptionHistory(): Observable<Subscription[]> { return this.api.get('subscriptions/me/history'); }
  requestSubscription(membershipPlanId: number, paymentMethod: PaymentMethod) {
    return this.api.postWithMessage<Subscription>('subscriptions/me', { membershipPlanId, paymentMethod });
  }

  getPayments(params: QueryParams): Observable<PagedResult<Payment>> { return this.api.get('payments/me', { params }); }

  getWorkoutPlan(): Observable<WorkoutPlan | null> { return this.api.get('workout-plans/me'); }
  getTodayWorkout(): Observable<TodayWorkout> { return this.api.get('workout-plans/me/today'); }
  getNutritionPlan(): Observable<NutritionPlan | null> { return this.api.get('nutrition-plans/me'); }

  getBookings(params: QueryParams): Observable<PagedResult<ClassBooking>> { return this.api.get('bookings/me', { params }); }

  getProgress(): Observable<ProgressOverview> { return this.api.get('progress/me'); }
  addProgress(body: ProgressEntryPayload): Observable<ProgressEntry> {
    return this.api.post('progress', body, { context: silentErrors() });
  }
  updateProgress(id: number, body: ProgressEntryPayload): Observable<ProgressEntry> {
    return this.api.put(`progress/${id}`, body, { context: silentErrors() });
  }
  deleteProgress(id: number) { return this.api.delete(`progress/${id}`); }
}

/** Endpoints used by the trainer dashboard (plan endpoints are also used by admins). */
@Injectable({ providedIn: 'root' })
export class TrainerApiService {
  private readonly api = inject(ApiService);

  getProfile(): Observable<TrainerAdmin> { return this.api.get('trainers/me'); }
  updateProfile(body: unknown): Observable<TrainerAdmin> { return this.api.put('trainers/me', body, { context: silentErrors() }); }

  getDashboard(): Observable<TrainerDashboard> { return this.api.get('trainers/me/dashboard'); }
  getMembers(params: QueryParams): Observable<PagedResult<TrainerMember>> { return this.api.get('trainers/me/members', { params }); }
  getSchedule(from?: string): Observable<ScheduleItem[]> { return this.api.get('trainers/me/schedule', { params: { from } }); }
  getRoster(classId: number, date: string): Observable<ClassRoster> { return this.api.get(`classes/${classId}/roster`, { params: { date } }); }
  setAttendance(bookingId: number, status: string): Observable<ClassBooking> {
    return this.api.patch(`bookings/${bookingId}/attendance`, { status });
  }

  getMember(id: number): Observable<MemberDetail> { return this.api.get(`members/${id}`); }
  getMemberProgress(id: number): Observable<ProgressOverview> { return this.api.get(`progress/member/${id}`); }

  getExercises(params: QueryParams): Observable<PagedResult<Exercise>> { return this.api.get('exercises', { params }); }
  trainerLookup(): Observable<Lookup[]> { return this.api.get('trainers/lookup'); }

  getWorkoutPlans(params: QueryParams): Observable<PagedResult<WorkoutPlanSummary>> { return this.api.get('workout-plans', { params }); }
  getWorkoutPlan(id: number): Observable<WorkoutPlan> { return this.api.get(`workout-plans/${id}`); }
  createWorkoutPlan(body: WorkoutPlanPayload): Observable<WorkoutPlan> { return this.api.post('workout-plans', body, { context: silentErrors() }); }
  updateWorkoutPlan(id: number, body: WorkoutPlanPayload): Observable<WorkoutPlan> {
    return this.api.put(`workout-plans/${id}`, body, { context: silentErrors() });
  }
  deleteWorkoutPlan(id: number) { return this.api.delete(`workout-plans/${id}`); }

  getNutritionPlans(params: QueryParams): Observable<PagedResult<NutritionPlanSummary>> { return this.api.get('nutrition-plans', { params }); }
  getNutritionPlan(id: number): Observable<NutritionPlan> { return this.api.get(`nutrition-plans/${id}`); }
  createNutritionPlan(body: NutritionPlanPayload): Observable<NutritionPlan> {
    return this.api.post('nutrition-plans', body, { context: silentErrors() });
  }
  updateNutritionPlan(id: number, body: NutritionPlanPayload): Observable<NutritionPlan> {
    return this.api.put(`nutrition-plans/${id}`, body, { context: silentErrors() });
  }
  deleteNutritionPlan(id: number) { return this.api.delete(`nutrition-plans/${id}`); }
}
