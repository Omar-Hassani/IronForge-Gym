using GymApp.Domain.Common;
using GymApp.Domain.Entities;
using GymApp.Domain.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace GymApp.Infrastructure.Persistence.Seed;

public static class DbSeeder
{
    private static string Img(string id, int w = 800) =>
        $"https://images.unsplash.com/{id}?auto=format&fit=crop&w={w}&q=80";

    public static async Task SeedAsync(IServiceProvider services, CancellationToken ct = default)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<ApplicationDbContext>();
        var userManager = sp.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = sp.GetRequiredService<RoleManager<IdentityRole>>();
        var config = sp.GetRequiredService<IConfiguration>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");

        await db.Database.MigrateAsync(ct);

        foreach (var role in Roles.All)
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole(role));

        var adminEmail = config["Seed:AdminEmail"] ?? "admin@ironforge.gym";
        var adminPassword = config["Seed:AdminPassword"] ?? "Admin@12345";
        await EnsureUserAsync(userManager, adminEmail, adminPassword, "System", "Admin", Roles.Admin, "+201000000000");

        if (!config.GetValue("Seed:DemoData", true) || await db.Trainers.AnyAsync(ct))
            return;

        logger.LogInformation("Seeding demo data...");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // ------------------------------------------------------------ Trainers
        var trainerSeeds = new[]
        {
            ("marcus@ironforge.gym", "Marcus", "Steel", "Bodybuilding & Hypertrophy", 12, "photo-1583454110551-21f2fa2afe61",
             "IFBB-certified coach and former national physique competitor. Marcus specialises in hypertrophy programming, symmetry and stage preparation."),
            ("omar@ironforge.gym", "Omar", "Haddad", "Powerlifting & Strength", 9, "photo-1567013127542-490d757e51fc",
             "Competitive powerlifter with a 300kg deadlift. Omar builds raw strength with smart periodisation and perfect technique."),
            ("sara@ironforge.gym", "Sara", "Mansour", "Fat Loss & Conditioning", 7, "photo-1594381898411-846e7d193883",
             "Certified strength & conditioning specialist. Sara combines HIIT, metabolic training and habit coaching for lasting fat loss."),
            ("khaled@ironforge.gym", "Khaled", "Nasser", "Sports Nutrition & Contest Prep", 10, "photo-1605296867304-46d5465a13f1",
             "Sports nutritionist and prep coach. Khaled designs evidence-based meal plans for bulking, cutting and peak week."),
        };

        var trainers = new List<Trainer>();
        foreach (var (email, first, last, specialty, years, photo, bio) in trainerSeeds)
        {
            var user = await EnsureUserAsync(userManager, email, "Trainer@12345", first, last, Roles.Trainer, null);
            var trainer = new Trainer
            {
                UserId = user.Id,
                Specialty = specialty,
                YearsOfExperience = years,
                Bio = bio,
                PhotoUrl = Img(photo, 600),
                InstagramUrl = "https://instagram.com/",
                FacebookUrl = "https://facebook.com/",
                YoutubeUrl = "https://youtube.com/"
            };
            trainers.Add(trainer);
        }
        db.Trainers.AddRange(trainers);

        // ------------------------------------------------------------ Membership plans
        var plans = new List<MembershipPlan>
        {
            new() { Name = "Starter", DurationInMonths = 1, Price = 49.99m, DisplayOrder = 1,
                Description = "Everything you need to start your journey.",
                Features = ["Full gym floor access", "Locker room & showers", "Free fitness assessment", "Mobile app access"] },
            new() { Name = "Pro", DurationInMonths = 3, Price = 129.99m, DisplayOrder = 2, IsPopular = true,
                Description = "Our most popular plan for serious progress.",
                Features = ["Everything in Starter", "Unlimited group classes", "Personal workout plan", "Monthly body composition scan"] },
            new() { Name = "Elite", DurationInMonths = 6, Price = 239.99m, DisplayOrder = 3,
                Description = "Coaching and nutrition for maximum results.",
                Features = ["Everything in Pro", "Custom nutrition plan", "2 PT sessions / month", "Priority class booking"] },
            new() { Name = "Champion", DurationInMonths = 12, Price = 419.99m, DisplayOrder = 4,
                Description = "A full year of transformation at the best price.",
                Features = ["Everything in Elite", "Weekly check-ins with coach", "Free gym merchandise", "Guest passes (4 / year)"] },
        };
        db.MembershipPlans.AddRange(plans);

        // ------------------------------------------------------------ Training programs
        db.TrainingPrograms.AddRange(
            new TrainingProgram { Name = "Mass Builder", Goal = ProgramGoal.Bulking, Level = ProgramLevel.Intermediate, DurationWeeks = 12, SessionsPerWeek = 5,
                ImageUrl = Img("photo-1534438327276-14e5300c3a48"),
                Description = "A high-volume hypertrophy program built around progressive overload and a push/pull/legs split. Designed to pack on quality muscle while staying lean." },
            new TrainingProgram { Name = "Shred Protocol", Goal = ProgramGoal.Cutting, Level = ProgramLevel.Intermediate, DurationWeeks = 8, SessionsPerWeek = 5,
                ImageUrl = Img("photo-1599058917212-d750089bc07e"),
                Description = "Strip body fat while preserving muscle with heavy compound lifts, metabolic finishers and structured cardio." },
            new TrainingProgram { Name = "Raw Strength 5x5", Goal = ProgramGoal.Strength, Level = ProgramLevel.Advanced, DurationWeeks = 10, SessionsPerWeek = 4,
                ImageUrl = Img("photo-1517836357463-d25dfeac3438"),
                Description = "Squat, bench, deadlift and press. A periodised strength block that drives your big lifts to new personal records." },
            new TrainingProgram { Name = "Foundation", Goal = ProgramGoal.Beginner, Level = ProgramLevel.Beginner, DurationWeeks = 6, SessionsPerWeek = 3,
                ImageUrl = Img("photo-1571019613454-1cb2f99b2d8b"),
                Description = "New to lifting? Learn the fundamental movement patterns, build a base of strength and create a sustainable training habit." });

        // ------------------------------------------------------------ Exercise library
        var exercises = new List<Exercise>
        {
            Ex("Barbell Bench Press", MuscleGroup.Chest, "Barbell", "Lie on a flat bench, lower the bar to mid-chest and press explosively."),
            Ex("Incline Dumbbell Press", MuscleGroup.Chest, "Dumbbells", "Press dumbbells on a 30° incline bench to target the upper chest."),
            Ex("Cable Crossover", MuscleGroup.Chest, "Cable", "Bring the handles together in a wide arc, squeezing the chest."),
            Ex("Deadlift", MuscleGroup.Back, "Barbell", "Hinge at the hips with a neutral spine and drive the floor away."),
            Ex("Pull-Up", MuscleGroup.Back, "Bodyweight", "Pull your chest to the bar with a full range of motion."),
            Ex("Barbell Row", MuscleGroup.Back, "Barbell", "Row the bar to your lower ribs while keeping your torso braced."),
            Ex("Lat Pulldown", MuscleGroup.Back, "Cable", "Pull the bar to your upper chest, driving the elbows down."),
            Ex("Overhead Press", MuscleGroup.Shoulders, "Barbell", "Press the bar overhead from the front rack position."),
            Ex("Lateral Raise", MuscleGroup.Shoulders, "Dumbbells", "Raise dumbbells to shoulder height with a slight elbow bend."),
            Ex("Face Pull", MuscleGroup.Shoulders, "Cable", "Pull the rope towards your face, externally rotating the shoulders."),
            Ex("Barbell Curl", MuscleGroup.Biceps, "Barbell", "Curl the bar without swinging, controlling the eccentric."),
            Ex("Hammer Curl", MuscleGroup.Biceps, "Dumbbells", "Curl with a neutral grip to hit the brachialis and forearms."),
            Ex("Tricep Pushdown", MuscleGroup.Triceps, "Cable", "Extend the elbows fully, keeping the upper arms pinned."),
            Ex("Skull Crusher", MuscleGroup.Triceps, "EZ Bar", "Lower the bar towards your forehead and extend."),
            Ex("Back Squat", MuscleGroup.Quads, "Barbell", "Squat below parallel with an upright torso and braced core."),
            Ex("Leg Press", MuscleGroup.Quads, "Machine", "Press the platform with feet shoulder-width apart."),
            Ex("Romanian Deadlift", MuscleGroup.Hamstrings, "Barbell", "Hinge with soft knees until you feel a deep hamstring stretch."),
            Ex("Lying Leg Curl", MuscleGroup.Hamstrings, "Machine", "Curl the pad towards your glutes, pausing at the top."),
            Ex("Hip Thrust", MuscleGroup.Glutes, "Barbell", "Drive the hips up with the upper back on a bench."),
            Ex("Standing Calf Raise", MuscleGroup.Calves, "Machine", "Rise onto your toes, pause, and lower into a full stretch."),
            Ex("Hanging Leg Raise", MuscleGroup.Abs, "Bodyweight", "Raise straight legs to hip height without swinging."),
            Ex("Cable Crunch", MuscleGroup.Abs, "Cable", "Crunch down, bringing elbows toward the knees."),
            Ex("Farmer's Walk", MuscleGroup.Forearms, "Dumbbells", "Walk with heavy dumbbells, shoulders packed and core tight."),
            Ex("Rowing Machine Intervals", MuscleGroup.Cardio, "Rower", "Alternate 30 seconds hard / 30 seconds easy."),
        };
        db.Exercises.AddRange(exercises);

        // ------------------------------------------------------------ Classes
        var classes = new List<GymClass>
        {
            Cls("HIIT Burn", trainers[2], DayOfWeek.Monday, 7, 0, 45, 20, "Studio A", "High-intensity intervals to torch calories."),
            Cls("Hypertrophy Lab", trainers[0], DayOfWeek.Monday, 18, 0, 60, 15, "Main Floor", "Coached muscle-building session focused on technique and tempo."),
            Cls("Powerlifting Clinic", trainers[1], DayOfWeek.Tuesday, 18, 30, 75, 12, "Platform Zone", "Master the squat, bench and deadlift."),
            Cls("Core & Conditioning", trainers[2], DayOfWeek.Wednesday, 7, 0, 45, 20, "Studio A", "Build a bulletproof core and work capacity."),
            Cls("Posing & Physique", trainers[0], DayOfWeek.Wednesday, 19, 0, 60, 10, "Studio B", "Stage posing practice for physique competitors."),
            Cls("Functional Conditioning", trainers[2], DayOfWeek.Thursday, 18, 0, 50, 18, "Turf Area", "Sleds, kettlebells and carries."),
            Cls("Strength Basics", trainers[1], DayOfWeek.Friday, 10, 0, 60, 12, "Platform Zone", "Perfect for beginners learning barbell lifts."),
            Cls("Boxing Fit", trainers[2], DayOfWeek.Saturday, 11, 0, 60, 16, "Studio B", "Pad work and bag drills for fitness."),
            Cls("Nutrition Workshop", trainers[3], DayOfWeek.Saturday, 13, 0, 45, 25, "Seminar Room", "Practical nutrition for performance and physique."),
            Cls("Mobility & Stretch", trainers[3], DayOfWeek.Sunday, 17, 0, 45, 20, "Studio A", "Improve range of motion and recover faster."),
        };
        db.GymClasses.AddRange(classes);
        await db.SaveChangesAsync(ct);

        // ------------------------------------------------------------ Members, subscriptions & payments
        var rnd = new Random(42);
        var memberSeeds = new[]
        {
            ("member@ironforge.gym", "Ahmed", "Ali"),
            ("youssef@example.com", "Youssef", "Ibrahim"),
            ("mona@example.com", "Mona", "Hassan"),
            ("david@example.com", "David", "Miller"),
            ("layla@example.com", "Layla", "Fathy"),
            ("karim@example.com", "Karim", "Saleh"),
            ("nour@example.com", "Nour", "Adel"),
            ("james@example.com", "James", "Wilson"),
        };

        var members = new List<MemberProfile>();
        for (var i = 0; i < memberSeeds.Length; i++)
        {
            var (email, first, last) = memberSeeds[i];
            var user = await EnsureUserAsync(userManager, email, "Member@12345", first, last, Roles.Member, $"+2010{rnd.Next(10000000, 99999999)}");
            user.CreatedAt = DateTime.UtcNow.AddDays(-rnd.Next(0, 170));
            await userManager.UpdateAsync(user);

            var profile = new MemberProfile
            {
                UserId = user.Id,
                HeightCm = 160 + rnd.Next(0, 30),
                WeightKg = 60 + rnd.Next(0, 40),
                Goal = (FitnessGoal)(i % 5),
                Gender = first is "Mona" or "Layla" or "Nour" ? Gender.Female : Gender.Male,
                DateOfBirth = today.AddYears(-(20 + rnd.Next(0, 20))).AddDays(-rnd.Next(0, 365)),
                AssignedTrainerId = trainers[i % 3].Id
            };
            members.Add(profile);
        }
        db.MemberProfiles.AddRange(members);
        await db.SaveChangesAsync(ct);

        // Demo member: Pro plan expiring in 5 days to showcase the renewal alert.
        var demo = members[0];
        AddSubscription(db, demo, plans[1], today.AddMonths(-3).AddDays(5), SubscriptionStatus.Active, PaymentMethod.CreditCard);
        AddSubscription(db, demo, plans[0], today.AddMonths(-4).AddDays(5), SubscriptionStatus.Expired, PaymentMethod.Cash);

        // Other members: spread over the last 6 months for meaningful revenue charts.
        for (var i = 1; i < members.Count; i++)
        {
            var plan = plans[rnd.Next(plans.Count)];
            var start = today.AddDays(-rnd.Next(0, 160));
            var end = start.AddMonths(plan.DurationInMonths).AddDays(-1);
            var status = end < today ? SubscriptionStatus.Expired : SubscriptionStatus.Active;
            AddSubscription(db, members[i], plan, start, status, (PaymentMethod)rnd.Next(0, 4));
        }
        // One pending subscription for the admin to activate.
        db.Subscriptions.Add(new Subscription
        {
            MemberProfile = members[^1], MembershipPlan = plans[2], Status = SubscriptionStatus.Pending,
            StartDate = today, EndDate = today.AddMonths(plans[2].DurationInMonths).AddDays(-1),
            Payments = [new Payment { Amount = plans[2].Price, Method = PaymentMethod.BankTransfer, Status = PaymentStatus.Pending }]
        });

        // ------------------------------------------------------------ Demo member workout plan (Push / Pull / Legs)
        Exercise E(string name) => exercises.First(e => e.Name == name);
        WorkoutExercise WE(string name, int sets, string reps, int rest, int order, string? notes = null) =>
            new() { Exercise = E(name), Sets = sets, Reps = reps, RestSeconds = rest, Order = order, Notes = notes };

        db.WorkoutPlans.Add(new WorkoutPlan
        {
            Title = "Push / Pull / Legs — Hypertrophy",
            Notes = "Increase load when you hit the top of the rep range on all sets.",
            MemberProfile = demo,
            TrainerId = trainers[0].Id,
            StartDate = today.AddDays(-21),
            Days =
            [
                new WorkoutDay { DayOfWeek = DayOfWeek.Saturday, Title = "Push (Chest, Shoulders, Triceps)", Exercises =
                    [WE("Barbell Bench Press", 4, "6-8", 120, 1, "Last set to failure"), WE("Incline Dumbbell Press", 3, "8-10", 90, 2),
                     WE("Overhead Press", 3, "8-10", 90, 3), WE("Lateral Raise", 4, "12-15", 60, 4), WE("Tricep Pushdown", 3, "10-12", 60, 5)] },
                new WorkoutDay { DayOfWeek = DayOfWeek.Sunday, Title = "Pull (Back, Biceps)", Exercises =
                    [WE("Deadlift", 3, "5", 180, 1), WE("Pull-Up", 4, "8-10", 90, 2), WE("Barbell Row", 3, "8-10", 90, 3),
                     WE("Face Pull", 3, "15", 60, 4), WE("Barbell Curl", 3, "10-12", 60, 5)] },
                new WorkoutDay { DayOfWeek = DayOfWeek.Monday, Title = "Legs", Exercises =
                    [WE("Back Squat", 4, "6-8", 150, 1), WE("Romanian Deadlift", 3, "8-10", 120, 2), WE("Leg Press", 3, "10-12", 90, 3),
                     WE("Lying Leg Curl", 3, "12", 60, 4), WE("Standing Calf Raise", 4, "12-15", 60, 5)] },
                new WorkoutDay { DayOfWeek = DayOfWeek.Tuesday, Title = "Rest & Recovery", IsRestDay = true },
                new WorkoutDay { DayOfWeek = DayOfWeek.Wednesday, Title = "Upper Body Power", Exercises =
                    [WE("Barbell Bench Press", 5, "5", 150, 1), WE("Barbell Row", 5, "5", 120, 2), WE("Skull Crusher", 3, "10", 60, 3), WE("Hammer Curl", 3, "10", 60, 4)] },
                new WorkoutDay { DayOfWeek = DayOfWeek.Thursday, Title = "Lower Body & Core", Exercises =
                    [WE("Hip Thrust", 4, "8-10", 90, 1), WE("Leg Press", 3, "15", 90, 2), WE("Hanging Leg Raise", 3, "12", 60, 3), WE("Cable Crunch", 3, "15", 60, 4)] },
                new WorkoutDay { DayOfWeek = DayOfWeek.Friday, Title = "Rest Day", IsRestDay = true },
            ]
        });

        // ------------------------------------------------------------ Demo member nutrition plan
        db.NutritionPlans.Add(new NutritionPlan
        {
            Title = "Lean Bulk — 2,900 kcal",
            Notes = "Drink at least 3 litres of water daily. Adjust carbs on rest days (-50g).",
            DailyCalories = 2900,
            StartDate = today.AddDays(-21),
            MemberProfile = demo,
            TrainerId = trainers[3].Id,
            Meals =
            [
                new Meal { Order = 1, Name = "Breakfast", Time = new TimeOnly(8, 0), Description = "4 whole eggs, 80g oats with banana and honey", Calories = 720, ProteinGrams = 34, CarbsGrams = 85, FatGrams = 24 },
                new Meal { Order = 2, Name = "Snack", Time = new TimeOnly(11, 0), Description = "Greek yogurt 250g, 30g almonds, berries", Calories = 430, ProteinGrams = 28, CarbsGrams = 25, FatGrams = 22 },
                new Meal { Order = 3, Name = "Lunch", Time = new TimeOnly(14, 0), Description = "200g chicken breast, 150g rice (cooked 300g), mixed salad", Calories = 680, ProteinGrams = 55, CarbsGrams = 90, FatGrams = 10 },
                new Meal { Order = 4, Name = "Pre-Workout", Time = new TimeOnly(17, 0), Description = "Whey shake with 2 rice cakes and peanut butter", Calories = 380, ProteinGrams = 30, CarbsGrams = 35, FatGrams = 12 },
                new Meal { Order = 5, Name = "Dinner", Time = new TimeOnly(21, 0), Description = "200g lean beef or salmon, sweet potato 250g, vegetables", Calories = 690, ProteinGrams = 48, CarbsGrams = 60, FatGrams = 26 },
            ]
        });

        // ------------------------------------------------------------ Demo member progress (every 2 weeks)
        for (var w = 8; w >= 0; w--)
        {
            var step = 8 - w;
            db.ProgressEntries.Add(new ProgressEntry
            {
                MemberProfile = demo,
                Date = today.AddDays(-w * 14),
                WeightKg = 78.0m + step * 0.6m,
                BodyFatPercentage = 18.0m - step * 0.4m,
                ChestCm = 100m + step * 0.7m,
                ArmsCm = 36m + step * 0.35m,
                WaistCm = 84m - step * 0.3m,
                ThighsCm = 56m + step * 0.4m
            });
        }

        // ------------------------------------------------------------ Bookings for the coming week
        foreach (var gc in classes.Take(4))
        {
            var date = NextDate(today, gc.DayOfWeek);
            db.ClassBookings.Add(new ClassBooking { MemberProfile = demo, GymClass = gc, ClassDate = date });
            for (var i = 1; i < 4; i++)
                db.ClassBookings.Add(new ClassBooking { MemberProfile = members[i], GymClass = gc, ClassDate = date });
        }

        // ------------------------------------------------------------ Public content
        db.Transformations.AddRange(
            new Transformation { Title = "Ahmed — Lost 18kg", DurationWeeks = 24, IsFeatured = true,
                BeforeImageUrl = Img("photo-1532384748853-8f54a8f476e2"), AfterImageUrl = Img("photo-1581009146145-b5ef050c2e1e"),
                Description = "From 102kg to 84kg while getting stronger on every lift. Consistency and a smart nutrition plan did the work." },
            new Transformation { Title = "Mona — Strength & Confidence", DurationWeeks = 16, IsFeatured = true,
                BeforeImageUrl = Img("photo-1518611012118-696072aa579a"), AfterImageUrl = Img("photo-1594381898411-846e7d193883"),
                Description = "Mona dropped 9% body fat and deadlifted twice her bodyweight." },
            new Transformation { Title = "Karim — Lean Bulk +7kg", DurationWeeks = 20, IsFeatured = true,
                BeforeImageUrl = Img("photo-1571019614242-c5c5dee9f50b"), AfterImageUrl = Img("photo-1583454110551-21f2fa2afe61"),
                Description = "Seven kilograms of quality muscle with minimal fat gain thanks to the Mass Builder program." },
            new Transformation { Title = "David — First Competition", DurationWeeks = 30,
                BeforeImageUrl = Img("photo-1550345332-09e3ac987658"), AfterImageUrl = Img("photo-1517836357463-d25dfeac3438"),
                Description = "Prepared for his first physique show and placed in the top 3." });

        db.Testimonials.AddRange(
            new Testimonial { Name = "Ahmed Ali", Role = "Member since 2023", Rating = 5,
                Content = "The coaches here changed my life. I lost 18kg and I'm stronger than ever. Best gym in the city!" },
            new Testimonial { Name = "Mona Hassan", Role = "Elite member", Rating = 5,
                Content = "Sara's conditioning classes are intense but so much fun. The community keeps me coming back." },
            new Testimonial { Name = "David Miller", Role = "Physique competitor", Rating = 5,
                Content = "Marcus and Khaled got me stage-ready for my first show. Their attention to detail is unmatched." },
            new Testimonial { Name = "Layla Fathy", Role = "Pro member", Rating = 4,
                Content = "Clean, well-equipped and the app makes tracking my progress super easy." });

        var adminUser = await userManager.FindByEmailAsync(adminEmail);
        db.BlogPosts.AddRange(
            Post("5 Rules for Building Muscle Faster", "5-rules-for-building-muscle-faster", "photo-1534438327276-14e5300c3a48", 3, adminUser?.Id,
                "Progressive overload, protein, sleep — master the fundamentals that drive real hypertrophy.",
                "<p>Building muscle is not complicated, but it does require consistency. Here are the five rules our coaches swear by.</p><h2>1. Progressive overload</h2><p>Add weight, reps or sets over time. Your muscles adapt only when challenged.</p><h2>2. Eat enough protein</h2><p>Aim for 1.6–2.2 g of protein per kg of bodyweight every day.</p><h2>3. Train each muscle twice a week</h2><p>Frequency matters. Splits such as Push/Pull/Legs make it easy.</p><h2>4. Sleep 7–9 hours</h2><p>Growth happens during recovery, not in the gym.</p><h2>5. Track everything</h2><p>Log your workouts and measurements. What gets measured gets improved.</p>"),
            Post("Cutting Without Losing Muscle", "cutting-without-losing-muscle", "photo-1599058917212-d750089bc07e", 10, adminUser?.Id,
                "How to diet down while keeping your hard-earned size and strength.",
                "<p>A successful cut is all about preserving muscle while losing fat.</p><h2>Moderate deficit</h2><p>Keep your deficit around 300–500 kcal per day.</p><h2>Keep lifting heavy</h2><p>Heavy compound lifts send the signal to keep muscle.</p><h2>High protein</h2><p>Protein needs actually increase during a diet.</p>"),
            Post("Beginner's Guide to the Big Three Lifts", "beginners-guide-to-the-big-three", "photo-1517836357463-d25dfeac3438", 20, adminUser?.Id,
                "Squat, bench press and deadlift: technique cues every beginner should know.",
                "<p>The squat, bench press and deadlift are the foundation of strength training.</p><h2>Squat</h2><p>Brace your core, sit between your hips and drive up through mid-foot.</p><h2>Bench press</h2><p>Retract your shoulder blades and keep your feet planted.</p><h2>Deadlift</h2><p>Keep the bar close, neutral spine, push the floor away.</p>"));

        db.ContactMessages.AddRange(
            new ContactMessage { Name = "Hany Mostafa", Email = "hany@example.com", Phone = "+201234567890", Subject = "Personal training prices",
                Message = "Hi, I'd like to know the price of personal training sessions with Marcus." },
            new ContactMessage { Name = "Emily Clark", Email = "emily@example.com", Subject = "Corporate membership",
                Message = "Do you offer corporate memberships for a team of 20 people?", IsRead = true });

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Demo data seeded.");
    }

    // ------------------------------------------------------------------ helpers

    private static async Task<ApplicationUser> EnsureUserAsync(UserManager<ApplicationUser> userManager,
        string email, string password, string first, string last, string role, string? phone)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user != null) return user;

        user = new ApplicationUser
        {
            UserName = email, Email = email, EmailConfirmed = true,
            FirstName = first, LastName = last, PhoneNumber = phone
        };
        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
            throw new InvalidOperationException($"Failed to seed user {email}: {string.Join("; ", result.Errors.Select(e => e.Description))}");

        await userManager.AddToRoleAsync(user, role);
        return user;
    }

    private static void AddSubscription(ApplicationDbContext db, MemberProfile member, MembershipPlan plan,
        DateOnly start, SubscriptionStatus status, PaymentMethod method)
    {
        db.Subscriptions.Add(new Subscription
        {
            MemberProfile = member,
            MembershipPlan = plan,
            StartDate = start,
            EndDate = start.AddMonths(plan.DurationInMonths).AddDays(-1),
            Status = status,
            Payments =
            [
                new Payment
                {
                    Amount = plan.Price, Method = method, Status = PaymentStatus.Completed,
                    PaymentDate = start.ToDateTime(new TimeOnly(10, 0), DateTimeKind.Utc),
                    TransactionReference = $"TX-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}"
                }
            ]
        });
    }

    private static DateOnly NextDate(DateOnly from, DayOfWeek day)
    {
        var diff = ((int)day - (int)from.DayOfWeek + 7) % 7;
        return from.AddDays(diff == 0 ? 7 : diff);
    }

    private static Exercise Ex(string name, MuscleGroup group, string equipment, string description) =>
        new() { Name = name, MuscleGroup = group, Equipment = equipment, Description = description };

    private static GymClass Cls(string title, Trainer trainer, DayOfWeek day, int hour, int minute, int duration, int capacity, string location, string description) =>
        new()
        {
            Title = title, Trainer = trainer, DayOfWeek = day, StartTime = new TimeOnly(hour, minute),
            DurationMinutes = duration, Capacity = capacity, Location = location, Description = description
        };

    private static BlogPost Post(string title, string slug, string image, int daysAgo, string? authorId, string summary, string content) =>
        new()
        {
            Title = title, Slug = slug, Summary = summary, Content = content, CoverImageUrl = Img(image, 1200),
            IsPublished = true, PublishedDate = DateTime.UtcNow.AddDays(-daysAgo), AuthorId = authorId
        };
}
