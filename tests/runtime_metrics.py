"""Process resident memory, Linux /proc or Windows process counters."""
import sys,ctypes
from pathlib import Path

def linux_memory(text):
    fields={}
    for line in text.splitlines():
        name,separator,value=line.partition(':')
        if name in ('VmRSS','VmHWM') and separator:
            number,unit=value.split()
            if unit!='kB':raise ValueError('Unexpected Linux memory unit')
            fields[name]=int(number)*1024
    return {'rss_bytes':fields['VmRSS'],'peak_rss_bytes':fields['VmHWM']}

def memory():
    if sys.platform.startswith('linux'):
        return linux_memory(Path('/proc/self/status').read_text())
    if sys.platform!='win32':return None
    from ctypes import wintypes
    class Counters(ctypes.Structure):
        _fields_=[('cb',wintypes.DWORD),('PageFaultCount',wintypes.DWORD)]+[(n,ctypes.c_size_t) for n in ('PeakWorkingSetSize','WorkingSetSize','QuotaPeakPagedPoolUsage','QuotaPagedPoolUsage','QuotaPeakNonPagedPoolUsage','QuotaNonPagedPoolUsage','PagefileUsage','PeakPagefileUsage')]
    c=Counters();c.cb=ctypes.sizeof(c)
    kernel=ctypes.WinDLL('kernel32');kernel.GetCurrentProcess.restype=wintypes.HANDLE
    api=ctypes.WinDLL('psapi').GetProcessMemoryInfo;api.argtypes=[wintypes.HANDLE,ctypes.POINTER(Counters),wintypes.DWORD];api.restype=wintypes.BOOL
    if not api(kernel.GetCurrentProcess(),ctypes.byref(c),c.cb):raise ctypes.WinError()
    return {'rss_bytes':c.WorkingSetSize,'peak_rss_bytes':c.PeakWorkingSetSize}
