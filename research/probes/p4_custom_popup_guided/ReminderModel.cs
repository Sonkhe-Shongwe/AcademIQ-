// EV-0309: isolated synthetic reminder lifecycle. No OS or database effects.
using System;
internal sealed class DemoReminder {
 internal int Generation { get; private set; }
 internal long Due { get; private set; }
 internal bool Pending { get; private set; }
 internal bool Presented { get; private set; }
 internal bool Closed { get; private set; }
 internal int Arm(long now,long delay) {
  if(Closed || Presented || now<0 || delay<1 || delay>60000 || now>long.MaxValue-delay || Generation==int.MaxValue)
   throw new InvalidOperationException("ARM_DENIED");
  Generation++;Due=now+delay;Pending=true;return Generation;
 }
 internal bool Cancel(int generation) {
  if(Closed || !Pending || generation!=Generation)return false;
  Pending=false;return true;
 }
 internal bool TakeDue(int generation,long now) {
  if(Closed || !Pending || Presented || generation!=Generation || now<Due)return false;
  Pending=false;Presented=true;return true;
 }
 internal void Exit(){Pending=false;Closed=true;}
 internal static int SelfTest(){
  int n=0; Action<bool> check=ok=>{if(!ok)throw new InvalidOperationException("SELFTEST_"+(n+1));n++;};
  var m=new DemoReminder();int first=m.Arm(100,10);
  check(first==1 && m.Pending);
  check(!m.TakeDue(first,109));
  check(m.Cancel(first));
  check(!m.TakeDue(first,120));
  int second=m.Arm(120,10);
  check(second==2 && m.Pending);
  check(!m.Cancel(first));
  check(!m.TakeDue(first,140));
  check(m.TakeDue(second,130));
  check(!m.TakeDue(second,140));
  bool refused=false;try{m.Arm(140,10);}catch(InvalidOperationException){refused=true;}check(refused);
  var x=new DemoReminder();int old=x.Arm(0,10);int newer=x.Arm(1,20);
  check(!x.TakeDue(old,20)&&!x.TakeDue(newer,20));
  x.Exit();check(!x.TakeDue(newer,21)&&!x.Pending&&x.Closed);
  refused=false;try{x.Arm(22,1);}catch(InvalidOperationException){refused=true;}check(refused);
  var y=new DemoReminder();refused=false;try{y.Arm(long.MaxValue,1);}catch(InvalidOperationException){refused=true;}check(refused&&!y.Pending);
  return n;
 }
}
