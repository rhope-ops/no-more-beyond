const f=setupProjectileFixture(true);f.step(720);const r=f.result();check(r.emitted>0&&r.peak>0,'reflection workload absent');return r;
