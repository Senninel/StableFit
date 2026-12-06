using Microsoft.EntityFrameworkCore;
using StableFit.API.Infrastructure;
using StableFit.Application;
using StableFit.Application.Interfaces;
using StableFit.Infrastructure;
using StableFit.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    // Document C# nullability: non-nullable reference properties become required and non-null,
    // so generated clients (orval) get exact types instead of `string | null | undefined` everywhere.
    options.SupportNonNullableReferenceTypes();
    options.NonNullableReferenceTypesAsRequired();
    // A nullable enum (BiologicalSex?, FitnessGoal?) is a $ref, and OpenAPI 3.0 ignores
    // `nullable` next to a bare $ref, so the spec claimed it was never null. allOf: [$ref] keeps
    // `nullable: true` (orval: `BiologicalSex | null`) and the named enum schemas.
    options.UseAllOfToExtendReferenceSchemas();
});
builder.Services.AddControllers();
builder.Services.AddCors();

// Secure cookie flag. Production: Always (requires HTTPS).
// Development: Secure only on HTTPS requests. SameAsRequest alone never *clears* the Secure = true
// that AuthController sets, and browsers keep Secure cookies over plain HTTP only on localhost,
// so the dev frontend opened from a phone (http://<PC IP>:5173) could not sign in.
var isDevelopment = builder.Environment.IsDevelopment();
builder.Services.Configure<CookiePolicyOptions>(options =>
{
    options.Secure = isDevelopment ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    if (!isDevelopment) return;
    options.OnAppendCookie = context =>
        context.CookieOptions.Secure = context.Context.Request.IsHttps;
    options.OnDeleteCookie = context =>
        context.CookieOptions.Secure = context.Context.Request.IsHttps;
});

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "StableFit API v1");
        options.DisplayRequestDuration();
    });

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<StableFitDbContext>();
    await db.Database.MigrateAsync();
}
else
{
    app.UseHttpsRedirection();
}

var corsOrigins = builder.Configuration.GetSection("CorsOrigins").Get<string[]>() ?? Array.Empty<string>();

app.UseCors(policy => policy
    .WithOrigins(corsOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials());

app.UseCookiePolicy();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

await app.RunAsync();
// SonarCloud trigger
