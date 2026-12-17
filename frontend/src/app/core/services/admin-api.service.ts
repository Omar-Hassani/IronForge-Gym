import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { silentErrors } from '../http/http-context';
import { Lookup, PagedResult, QueryParams } from '../models/api.models';
import {
  BlogPost, BlogPostListItem, Exercise, GymClass, MemberDetail, MembershipPlan, Payment, Subscription,
  Testimonial, TrainerAdmin, TrainingProgram, Transformation,
} from '../models/domain.models';
import { ApiService } from './api.service';

export interface MonthlyValue { year: number; month: number; value: number; }
export interface LabelValue { label: string; value: number; }

export interface AdminDashboard {
  activeMembers: number;
  totalMembers: number;
  totalTrainers: number;
  newMembersThisMonth: number;
  newMembersLastMonth: number;
  revenueThisMonth: number;
  revenueLastMonth: number;
  revenueChangePercent: number | null;
  pendingSubscriptions: number;
  pendingPayments: number;
  pendingPaymentsAmount: number;
  expiringSoonCount: number;
  expiringSoonDays: number;
  unreadMessages: number;
  bookingsThisWeek: number;
  revenueByMonth: MonthlyValue[];
  newMembersByMonth: MonthlyValue[];
  activeMembersByPlan: LabelValue[];
  subscriptionsByStatus: LabelValue[];
  expiringSoon: Subscription[];
}

export interface MemberListItem extends Omit<MemberDetail, 'firstName' | 'lastName' | 'heightCm' | 'weightKg' | 'dateOfBirth' | 'age' | 'bmi'> {}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

/** CRUD operations for one API resource. */
export interface CrudResource<T> {
  list(params: QueryParams): Observable<PagedResult<T>>;
  create(body: unknown): Observable<T>;
  update(id: number, body: unknown): Observable<T>;
  remove(id: number): Observable<unknown>;
}

/** Wraps a non-paged array endpoint as a single page (for small lists like plans/testimonials). */
function asPage<T>(items: T[]): PagedResult<T> {
  return { items, pageNumber: 1, pageSize: items.length, totalCount: items.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false };
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly api = inject(ApiService);

  private crud<T>(path: string, listPath = path): CrudResource<T> {
    return {
      list: (params) => this.api.get<PagedResult<T>>(listPath, { params }),
      create: (body) => this.api.post<T>(path, body, { context: silentErrors() }),
      update: (id, body) => this.api.put<T>(`${path}/${id}`, body, { context: silentErrors() }),
      remove: (id) => this.api.delete(`${path}/${id}`),
    };
  }

  readonly members = this.crud<MemberListItem>('members');
  readonly trainers = this.crud<TrainerAdmin>('trainers', 'trainers/admin');
  readonly programs = this.crud<TrainingProgram>('programs');
  readonly exercises = this.crud<Exercise>('exercises');
  readonly classes = this.crud<GymClass>('classes');
  readonly transformations = this.crud<Transformation>('transformations');
  readonly blog = this.crud<BlogPostListItem>('blog', 'blog/admin');

  readonly plans: CrudResource<MembershipPlan> = {
    ...this.crud<MembershipPlan>('membership-plans'),
    list: () => this.api.get<MembershipPlan[]>('membership-plans', { params: { includeInactive: true } }).pipe(map(asPage)),
  };

  readonly testimonials: CrudResource<Testimonial> = {
    ...this.crud<Testimonial>('testimonials'),
    list: () => this.api.get<Testimonial[]>('testimonials', { params: { includeInactive: true } }).pipe(map(asPage)),
  };

  getDashboard(): Observable<AdminDashboard> { return this.api.get('admin/dashboard'); }

  // ---- members
  getMember(id: number): Observable<MemberDetail> { return this.api.get(`members/${id}`); }
  setMemberActive(id: number, isActive: boolean) { return this.api.patch(`members/${id}/status`, { isActive }); }
  memberLookup(search: string): Observable<Lookup[]> { return this.api.get('members/lookup', { params: { search } }); }
  trainerLookup(): Observable<Lookup[]> { return this.api.get('trainers/lookup'); }

  // ---- blog (full post for editing)
  getBlogPost(id: number): Observable<BlogPost> { return this.api.get(`blog/admin/${id}`); }

  // ---- subscriptions
  getSubscriptions(params: QueryParams): Observable<PagedResult<Subscription>> { return this.api.get('subscriptions', { params }); }
  createSubscription(body: unknown): Observable<Subscription> { return this.api.post('subscriptions', body, { context: silentErrors() }); }
  activateSubscription(id: number): Observable<Subscription> { return this.api.post(`subscriptions/${id}/activate`, { markPaymentsCompleted: true }); }
  renewSubscription(id: number, body: unknown): Observable<Subscription> { return this.api.post(`subscriptions/${id}/renew`, body, { context: silentErrors() }); }
  cancelSubscription(id: number, reason: string | null): Observable<Subscription> { return this.api.post(`subscriptions/${id}/cancel`, { reason }); }

  // ---- payments
  getPayments(params: QueryParams): Observable<PagedResult<Payment>> { return this.api.get('payments', { params }); }
  createPayment(body: unknown): Observable<Payment> { return this.api.post('payments', body, { context: silentErrors() }); }
  setPaymentStatus(id: number, status: string): Observable<Payment> { return this.api.patch(`payments/${id}/status`, { status }); }

  // ---- contact messages
  getMessages(params: QueryParams): Observable<PagedResult<ContactMessage>> { return this.api.get('contact-messages', { params }); }
  openMessage(id: number): Observable<ContactMessage> { return this.api.get(`contact-messages/${id}`); }
  setMessageRead(id: number, isRead: boolean) { return this.api.patch(`contact-messages/${id}/read`, { isRead }); }
  deleteMessage(id: number) { return this.api.delete(`contact-messages/${id}`); }
}
