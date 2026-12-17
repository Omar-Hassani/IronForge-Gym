namespace GymApp.Domain.Enums;

public enum SubscriptionStatus { Pending = 0, Active = 1, Expired = 2, Cancelled = 3 }

public enum PaymentStatus { Pending = 0, Completed = 1, Failed = 2, Refunded = 3 }

public enum PaymentMethod { Cash = 0, CreditCard = 1, BankTransfer = 2, Wallet = 3, Online = 4 }

public enum ProgramLevel { Beginner = 0, Intermediate = 1, Advanced = 2 }

public enum ProgramGoal { Bulking = 0, Cutting = 1, Strength = 2, Beginner = 3 }

public enum FitnessGoal { LoseWeight = 0, BuildMuscle = 1, Strength = 2, Endurance = 3, GeneralFitness = 4 }

public enum Gender { Male = 0, Female = 1 }

public enum MuscleGroup
{
    Chest = 0, Back = 1, Shoulders = 2, Biceps = 3, Triceps = 4, Forearms = 5, Abs = 6,
    Quads = 7, Hamstrings = 8, Glutes = 9, Calves = 10, FullBody = 11, Cardio = 12
}

public enum BookingStatus { Booked = 0, Cancelled = 1, Attended = 2, NoShow = 3 }
