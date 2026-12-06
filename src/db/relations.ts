import { relations } from 'drizzle-orm';
import {
  admins,
  activityLogs,
  birthdayEmailLogs,
  emailEvents,
  members,
  registrationRequests,
  subUnits,
  systemSettings,
  updateRequests,
} from './schema';

export const subUnitsRelations = relations(subUnits, ({ many }) => ({
  members: many(members),
  registrationRequests: many(registrationRequests),
}));

export const membersRelations = relations(members, ({ one, many }) => ({
  subUnit: one(subUnits, { fields: [members.subUnitId], references: [subUnits.id] }),
  updateRequests: many(updateRequests),
  birthdayEmailLogs: many(birthdayEmailLogs),
}));

export const adminsRelations = relations(admins, ({ many }) => ({
  reviewedRegistrations: many(registrationRequests),
  reviewedUpdates: many(updateRequests),
  activityLogs: many(activityLogs),
  updatedSettings: many(systemSettings),
}));

export const registrationRequestsRelations = relations(registrationRequests, ({ one }) => ({
  subUnit: one(subUnits, { fields: [registrationRequests.subUnitId], references: [subUnits.id] }),
  reviewer: one(admins, { fields: [registrationRequests.reviewedBy], references: [admins.id] }),
}));

export const updateRequestsRelations = relations(updateRequests, ({ one }) => ({
  member: one(members, { fields: [updateRequests.memberId], references: [members.id] }),
  reviewer: one(admins, { fields: [updateRequests.reviewedBy], references: [admins.id] }),
}));

export const birthdayEmailLogsRelations = relations(birthdayEmailLogs, ({ one }) => ({
  member: one(members, { fields: [birthdayEmailLogs.memberId], references: [members.id] }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  actor: one(admins, { fields: [activityLogs.actorAdminId], references: [admins.id] }),
}));

export const systemSettingsRelations = relations(systemSettings, ({ one }) => ({
  updatedByAdmin: one(admins, { fields: [systemSettings.updatedBy], references: [admins.id] }),
}));

export const emailEventsRelations = relations(emailEvents, ({}) => ({}));
