import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { silentErrors } from '../http/http-context';
import { PagedResult, QueryParams } from '../models/api.models';
import {
  BlogPost, BlogPostListItem, ClassBooking, ContactMessageRequest, MembershipPlan, ScheduleItem,
  Testimonial, Trainer, TrainerDetail, TrainingProgram, Transformation,
} from '../models/domain.models';
import { ApiService } from './api.service';

/** Endpoints used by the public website. */
@Injectable({ providedIn: 'root' })
export class PublicApiService {
  private readonly api = inject(ApiService);

  getTrainers(params: QueryParams = {}): Observable<PagedResult<Trainer>> {
    return this.api.get('trainers', { params });
  }

  getTrainer(id: number): Observable<TrainerDetail> {
    return this.api.get(`trainers/${id}`, { context: silentErrors() });
  }

  getPlans(): Observable<MembershipPlan[]> {
    return this.api.get('membership-plans');
  }

  getPrograms(params: QueryParams = {}): Observable<PagedResult<TrainingProgram>> {
    return this.api.get('programs', { params });
  }

  getProgram(id: number): Observable<TrainingProgram> {
    return this.api.get(`programs/${id}`, { context: silentErrors() });
  }

  getSchedule(from?: string): Observable<ScheduleItem[]> {
    return this.api.get('classes/schedule', { params: { from } });
  }

  getTransformations(params: QueryParams = {}): Observable<PagedResult<Transformation>> {
    return this.api.get('transformations', { params });
  }

  getBlogPosts(params: QueryParams = {}): Observable<PagedResult<BlogPostListItem>> {
    return this.api.get('blog', { params });
  }

  getBlogPost(slug: string): Observable<BlogPost> {
    return this.api.get(`blog/${encodeURIComponent(slug)}`, { context: silentErrors() });
  }

  getTestimonials(): Observable<Testimonial[]> {
    return this.api.get('testimonials');
  }

  sendContactMessage(body: ContactMessageRequest) {
    return this.api.postWithMessage('contact-messages', body, { context: silentErrors() });
  }

  bookClass(gymClassId: number, classDate: string) {
    return this.api.postWithMessage<ClassBooking>('bookings', { gymClassId, classDate });
  }

  cancelBooking(id: number) {
    return this.api.delete(`bookings/${id}`);
  }
}
