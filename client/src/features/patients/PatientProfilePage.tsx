import React from 'react';
import { AccountProfileView } from '../auth/AccountProfileView';

export const PatientProfilePage: React.FC = () => {
  return (
    <AccountProfileView
      wrapperClassName="container"
      wrapperStyle={{ padding: '3rem 1.5rem', maxWidth: '1040px' }}
    />
  );
};
