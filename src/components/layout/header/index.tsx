import React from 'react';

import { Layout, Nav, Avatar, Button } from '@douyinfe/semi-ui';
import { IconExit, IconHome, IconTerminal } from '@douyinfe/semi-icons';
import { useUserInfo } from '$hooks/use-user-info';
import { Api } from '$utils/request';

const Header = () => {
  const user = useUserInfo();

  const handleLogout = async () => {
    try {
      await Api.auth.logout();
    } finally {
      window.location.reload();
    }
  };

  return (
    <Layout.Header style={{ backgroundColor: 'var(--semi-color-bg-1)' }}>
      <div>
        <Nav mode="horizontal" defaultSelectedKeys={['Home']}>
          <Nav.Header>
            <IconTerminal style={{ fontSize: 36, color: 'var(--semi-color-text-0)' }} />
          </Nav.Header>
          <Nav.Item itemKey="Home" text="Brando" icon={<IconHome size="large" />} />
          <Nav.Footer>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar color="orange" size="small" src={user?.faceUrl}>
                {user ? user.nickname : ''}
              </Avatar>
              {user && (
                <Button
                  theme="borderless"
                  type="tertiary"
                  size="small"
                  icon={<IconExit />}
                  onClick={handleLogout}
                >
                  退出
                </Button>
              )}
            </div>
          </Nav.Footer>
        </Nav>
      </div>
    </Layout.Header>
  );
};

export default Header;
