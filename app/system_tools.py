import base64
import platform
import subprocess

CREATE_NEW_CONSOLE = 0x00000010


def _volume_argv(vk: str) -> list:
    """通过 keybd_event 注入音量键（SendKeys 不支持媒体键，此法与物理按键等效）。

    脚本经 Base64(-EncodedCommand) 传递，避免多层引号转义问题。
    """
    script = (
        "Add-Type -MemberDefinition "
        "'[DllImport(\"user32.dll\")]public static extern void "
        "keybd_event(byte bVk,byte bScan,uint dwFlags,UIntPtr dwExtraInfo);' "
        "-Name VKey -Namespace Win;"
        f"[Win.VKey]::keybd_event({vk},0,0,[UIntPtr]::Zero);"
        f"[Win.VKey]::keybd_event({vk},0,2,[UIntPtr]::Zero)"
    )
    encoded = base64.b64encode(script.encode("utf-16-le")).decode()
    return ["powershell.exe", "-NoProfile", "-EncodedCommand", encoded]


TOOLS = [
    {
        "id": "devmgmt", "name": "设备管理器", "group": "系统管理",
        "desc": "查看与管理硬件设备", "uac": False,
        "argv": ["mmc.exe", "devmgmt.msc"],
    },
    {
        "id": "diskmgmt", "name": "磁盘管理", "group": "系统管理",
        "desc": "查看磁盘与分区（需管理员）", "uac": True,
        "argv": ["mmc.exe", "diskmgmt.msc"],
    },
    {
        "id": "services", "name": "系统服务", "group": "系统管理",
        "desc": "管理系统服务", "uac": False,
        "argv": ["mmc.exe", "services.msc"],
    },
    {
        "id": "taskmgr", "name": "任务管理器", "group": "系统管理",
        "desc": "查看进程与性能", "uac": False,
        "argv": ["taskmgr.exe"],
    },
    {
        "id": "envvars", "name": "环境变量", "group": "系统管理",
        "desc": "编辑用户环境变量", "uac": False,
        "argv": ["rundll32.exe", "sysdm.cpl,EditEnvironmentVariables"],
    },
    {
        "id": "ping", "name": "Ping 测试", "group": "网络工具",
        "desc": "新终端中 ping www.baidu.com", "uac": False, "newConsole": True,
        "argv": ["cmd.exe", "/K", "ping www.baidu.com"],
    },
    {
        "id": "wifi-on", "name": "打开 WiFi", "group": "网络工具",
        "desc": "启用无线网卡（需管理员）", "uac": True,
        "argv": ["netsh", "interface", "set", "interface", "WLAN", "admin=enable"],
    },
    {
        "id": "wifi-off", "name": "关闭 WiFi", "group": "网络工具",
        "desc": "禁用无线网卡（需管理员）", "uac": True,
        "argv": ["netsh", "interface", "set", "interface", "WLAN", "admin=disable"],
    },
    {
        "id": "camera", "name": "摄像头设置", "group": "设备与设置",
        "desc": "打开摄像头隐私开关页", "uac": False,
        "argv": ["cmd.exe", "/c", "start", "ms-settings:privacy-webcam"],
    },
    {
        "id": "bluetooth", "name": "蓝牙设置", "group": "设备与设置",
        "desc": "打开蓝牙开关页", "uac": False,
        "argv": ["cmd.exe", "/c", "start", "ms-settings:bluetooth"],
    },
    {
        "id": "vol-up", "name": "增大音量", "group": "设备与设置",
        "desc": "音量 +（模拟音量键）", "uac": False,
        "argv": _volume_argv("0xAF"),
    },
    {
        "id": "vol-down", "name": "减少音量", "group": "设备与设置",
        "desc": "音量 -（模拟音量键）", "uac": False,
        "argv": _volume_argv("0xAE"),
    },
    {
        "id": "theme", "name": "Windows 主题", "group": "设备与设置",
        "desc": "打开个性化设置页", "uac": False,
        "argv": ["cmd.exe", "/c", "start", "ms-settings:personalization"],
    },
    {
        "id": "powersleep", "name": "电源和睡眠", "group": "设备与设置",
        "desc": "打开电源和睡眠设置页", "uac": False,
        "argv": ["cmd.exe", "/c", "start", "ms-settings:powersleep"],
    },
]


def list_tools() -> list:
    return [
        {
            "id": t["id"],
            "name": t["name"],
            "group": t["group"],
            "desc": t["desc"],
            "uac": t["uac"],
        }
        for t in TOOLS
    ]


def _uac_exec(argv) -> None:
    exe = argv[0]
    rest = subprocess.list2cmdline(argv[1:])
    ps = f"Start-Process '{exe}' -ArgumentList '{rest}' -Verb RunAs"
    subprocess.Popen(["powershell.exe", "-NoProfile", "-Command", ps])


def run_tool(tid: str) -> dict:
    tool = next((t for t in TOOLS if t["id"] == tid), None)
    if not tool:
        return {"ok": False, "error": "工具不存在"}
    if platform.system() != "Windows":
        return {
            "ok": True,
            "executed": False,
            "argv": tool["argv"],
            "note": "非 Windows 平台仅返回组装结果，不实际执行",
        }
    argv = tool["argv"]
    if tool.get("uac"):
        _uac_exec(argv)
    elif tool.get("newConsole"):
        subprocess.Popen(argv, creationflags=CREATE_NEW_CONSOLE)
    else:
        subprocess.Popen(argv)
    return {"ok": True, "executed": True}