import type { ProtectionPlan, Technician } from '@workspace/api-client-react';

export const demoPlans: ProtectionPlan[] = [
  {
    id: 1,
    name: 'Monthly Booking Pass',
    price: 99,
    cadence: 'month',
    description: 'A simple monthly booking pass for homeowners who want priority help.',
    benefits: ['Priority booking', 'Clear visit coordination', 'Book appliance or plumbing help'],
    subscriberCount: 0,
  },
  {
    id: 2,
    name: 'Annual Booking Pass',
    price: 1000,
    cadence: 'year',
    description: 'One annual booking pass for the year ahead.',
    benefits: ['Priority booking', 'Clear visit coordination', 'Book appliance or plumbing help'],
    subscriberCount: 0,
  },
];

export const demoTechnicians: Technician[] = [
  { id: 1, name: 'Rohan Mehta', trade: 'appliance', specialty: 'Washers & dryers', rating: 4.9, jobsCompleted: 186, serviceArea: 'South + Central', availability: 'Available today' },
  { id: 2, name: 'Priya Nair', trade: 'appliance', specialty: 'Cooling & HVAC', rating: 4.8, jobsCompleted: 142, serviceArea: 'West + Central', availability: 'Next slot tomorrow' },
  { id: 3, name: 'Dev Shah', trade: 'appliance', specialty: 'Refrigeration', rating: 4.7, jobsCompleted: 98, serviceArea: 'North + East', availability: 'Available today' },
  { id: 4, name: 'Amit Joshi', trade: 'plumbing', specialty: 'Leaks, drains & water heaters', rating: 4.9, jobsCompleted: 121, serviceArea: 'South + East', availability: 'Available today' },
];
