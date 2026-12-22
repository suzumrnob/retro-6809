#include <stdio.h>
#include <math.h>
double a[8] = { 1.5, -2.25, 3.14159265, 1e10, 1.0e-5, 100.0, 0.1, 7.0 };
float ff[3] = { 0.5, -1.25, 1e3 };
cmp(p,q) double *p,*q; { return *p < *q ? -1 : *p > *q; }
main()
{
    int i,j; double x; float f; long l;
    for (i=0;i<8;i++) printf("%f %e %g %10.3f|%-12.4e|%.0f\n",a[i],a[i],a[i],a[i],a[i],a[i]);
    for (i=0;i<8;i++) for(j=0;j<8;j++) printf("%.6g %.6g %.6g %.6g %d%d%d\n",a[i]+a[j],a[i]-a[j],a[i]*a[j],a[i]/a[j],a[i]<a[j],a[i]==a[j],a[i]>=a[j]);
    for (i=0;i<3;i++) printf("%g %g\n",ff[i],ff[i]*2);
    f = 3; f += 1.5; f++; x = f--; printf("%g %g %d %ld\n",f,x,(int)f,(long)(f*1000));
    l = 123456; x = l; x /= 1000; i = x; printf("%g %d\n",x,i);
    for (x = -7.0; x <= 7.0; x += 1.75) printf("%.7g %.7g %.7g %.7g\n",sin(x),cos(x),atan(x),exp(x));
    for (x = 0.1; x < 2000.0; x *= 5) printf("%.7g %.7g %.7g %.7g %.7g\n",sqrt(x),log(x),log10(x),pow(x,1.5),pow(x,-2.0));
    printf("%g %g %g %g %g\n",floor(-2.5),ceil(2.1),fmod(10.5,3.0),atan2(1.0,-1.0),fabs(-3.5));
    printf("%.7g %.7g %.7g\n",atof("3.25e2"),atof("-0.001234"),atof("1e20"));
    { double d; float g; int n; n = sscanf("12.5 -3e2 77","%lf %f %d",&d,&g,&i); printf("%d %g %g %d\n",n,d,g,i); }
    qsort(a,8,sizeof(double),cmp); for (i=0;i<8;i++) printf("%g ",a[i]); printf("\n");
    printf("%.10g %.9g\n",0.3,1.0/3.0); printf("%5.1f|%05.1f|%+.2f\n",2.25,-2.35,1.0);
}
