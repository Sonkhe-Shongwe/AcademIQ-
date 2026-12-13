// Compile-surface only: no entry point, runtime initialization or OS calls.
using Microsoft.Windows.AppNotifications;
namespace AcademIQ.P4.SdkProbe;
internal static class NotificationContract
{
    internal static System.Type ManagerType => typeof(AppNotificationManager);
    internal static System.Type SettingType => typeof(AppNotificationSetting);
    internal static bool PermissionProven(AppNotificationSetting sdkSetting,
                                          bool independentlyVerifiedEnabled)
        => independentlyVerifiedEnabled && sdkSetting == AppNotificationSetting.Enabled;
}
