"""Small checks for the portable resource sampler."""
import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from runtime_metrics import linux_memory,memory
class MetricChecks(unittest.TestCase):
 def test_linux_fields_use_kibibytes(self):
  self.assertEqual(linux_memory('Name:\tpython\nVmHWM:\t2000 kB\nVmRSS:\t1000 kB\n'),{'rss_bytes':1024000,'peak_rss_bytes':2048000})
 def test_running_process_has_positive_memory(self):
  result=memory()
  if result is not None:self.assertGreater(result['rss_bytes'],0);self.assertGreaterEqual(result['peak_rss_bytes'],result['rss_bytes'])
if __name__=='__main__':unittest.main(verbosity=2)
