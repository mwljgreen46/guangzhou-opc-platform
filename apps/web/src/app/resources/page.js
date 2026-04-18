'use client';
import { useState, useEffect } from 'react';
import { Card, Row, Col, Button, DatePicker, Tag, List, Typography, Space, Modal, Tabs, Empty, Spin, Alert, Input } from 'antd';
import { CalendarOutlined, PlusOutlined, TeamOutlined, EnvironmentOutlined } from '@ant-design/icons';
import PortalLayout from '../../components/layout/PortalLayout';
import { apiGet, apiPost } from '../../lib/api';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [activities, setActivities] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [mySignups, setMySignups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bookingModal, setBookingModal] = useState(null);
  const [bookingTime, setBookingTime] = useState(null);
  const [bookingRemark, setBookingRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const [rRes, aRes, bRes, sRes] = await Promise.allSettled([
        apiGet('/api/resources'),
        apiGet('/api/activities'),
        apiGet('/api/resources/bookings/me'),
        apiGet('/api/activities/signups/me'),
      ]);
      if (rRes.status === 'fulfilled') setResources(rRes.value.data || []);
      if (aRes.status === 'fulfilled') setActivities(aRes.value.data || []);
      if (bRes.status === 'fulfilled') setMyBookings(bRes.value.data || []);
      if (sRes.status === 'fulfilled') setMySignups(sRes.value.data || []);
    } finally {
      setLoading(false);
    }
  }

  async function bookResource() {
    if (!bookingModal || !bookingTime) return;
    setSubmitting(true);
    setError('');
    try {
      await apiPost(`/api/resources/${bookingModal.id}/bookings`, {
        startTime: bookingTime[0].toISOString(),
        endTime: bookingTime[1].toISOString(),
        remark: bookingRemark,
      });
      setBookingModal(null);
      setBookingTime(null);
      setBookingRemark('');
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function signupActivity(activityId) {
    try {
      await apiPost(`/api/activities/${activityId}/signups`, {});
      loadData();
    } catch (e) {
      Modal.error({ title: '报名失败', content: e.message });
    }
  }

  const signedIds = new Set(mySignups.map(s => s.activityId));

  if (loading) return <PortalLayout><div style={{ textAlign: 'center', padding: 60 }}><Spin /></div></PortalLayout>;

  return (
    <PortalLayout>
      <Tabs items={[
        {
          key: 'resources',
          label: <Space><CalendarOutlined />资源预约</Space>,
          children: (
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={16}>
                <Title level={5} style={{ marginBottom: 16 }}>可预约资源</Title>
                <Row gutter={[12, 12]}>
                  {resources.length === 0 ? <Col xs={24}><Empty /></Col> : resources.map(r => (
                    <Col xs={24} sm={12} key={r.id}>
                      <Card style={{ borderRadius: 12 }} hoverable>
                        <Space direction="vertical" style={{ width: '100%' }}>
                          <Space>
                            <Text strong style={{ fontSize: 16 }}>{r.name}</Text>
                            <Tag color="blue">{r.category}</Tag>
                          </Space>
                          {r.location && <Text type="secondary" style={{ fontSize: 13 }}><EnvironmentOutlined /> {r.location}</Text>}
                          {r.capacity && <Text type="secondary" style={{ fontSize: 13 }}><TeamOutlined /> 容纳 {r.capacity} 人</Text>}
                          {r.openHours && <Text type="secondary" style={{ fontSize: 13 }}>⏰ {r.openHours}</Text>}
                          <Button type="primary" size="small" onClick={() => { setBookingModal(r); setError(''); }}>预约</Button>
                        </Space>
                      </Card>
                    </Col>
                  ))}
                </Row>
              </Col>

              <Col xs={24} lg={8}>
                <Card title="我的预约" style={{ borderRadius: 12 }}>
                  {myBookings.length === 0 ? <Empty description="暂无预约" /> : (
                    <List
                      size="small"
                      dataSource={myBookings}
                      renderItem={b => (
                        <List.Item>
                          <div>
                            <Text strong>{b.resource?.name}</Text>
                            <div style={{ fontSize: 12, color: '#999' }}>
                              {new Date(b.startTime).toLocaleString()} ~ {new Date(b.endTime).toLocaleString()}
                            </div>
                          </div>
                          <Tag color={b.status === 'BOOKED' ? 'processing' : b.status === 'CANCELLED' ? 'error' : 'success'}>
                            {b.status === 'BOOKED' ? '已预约' : b.status === 'CANCELLED' ? '已取消' : '已完成'}
                          </Tag>
                        </List.Item>
                      )}
                    />
                  )}
                </Card>
              </Col>
            </Row>
          ),
        },
        {
          key: 'activities',
          label: <Space><TeamOutlined />活动报名</Space>,
          children: (
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={16}>
                <Row gutter={[12, 12]}>
                  {activities.length === 0 ? <Col xs={24}><Empty /></Col> : activities.map(a => (
                    <Col xs={24} key={a.id}>
                      <Card style={{ borderRadius: 12 }}>
                        <Row justify="space-between" align="top">
                          <Col flex={1}>
                            <Space align="start" direction="vertical" size={4}>
                              <Space>
                                <Text strong style={{ fontSize: 16 }}>{a.title}</Text>
                                <Tag color="purple">{a.category}</Tag>
                              </Space>
                              <Paragraph type="secondary" style={{ margin: 0 }}>{a.description}</Paragraph>
                              <Space>
                                {a.location && <Text style={{ fontSize: 13 }}><EnvironmentOutlined /> {a.location}</Text>}
                                <Text style={{ fontSize: 13 }}>⏰ {new Date(a.startTime).toLocaleString()}</Text>
                                <Text style={{ fontSize: 13 }}><TeamOutlined /> {a._count?.signups}/{a.maxSignups} 人</Text>
                              </Space>
                            </Space>
                          </Col>
                          <Col>
                            {signedIds.has(a.id) ? (
                              <Tag color="success">已报名</Tag>
                            ) : a._count?.signups >= a.maxSignups ? (
                              <Tag color="error">已满</Tag>
                            ) : (
                              <Button type="primary" size="small" onClick={() => signupActivity(a.id)}>报名</Button>
                            )}
                          </Col>
                        </Row>
                      </Card>
                    </Col>
                  ))}
                </Row>
              </Col>

              <Col xs={24} lg={8}>
                <Card title="我的报名" style={{ borderRadius: 12 }}>
                  {mySignups.length === 0 ? <Empty description="暂无报名" /> : (
                    <List
                      size="small"
                      dataSource={mySignups}
                      renderItem={s => (
                        <List.Item>
                          <div>
                            <Text strong style={{ fontSize: 13 }}>{s.activity?.title}</Text>
                            <div style={{ fontSize: 11, color: '#999' }}>{new Date(s.activity?.startTime).toLocaleDateString()}</div>
                          </div>
                          <Tag color="success">已报名</Tag>
                        </List.Item>
                      )}
                    />
                  )}
                </Card>
              </Col>
            </Row>
          ),
        },
      ]} />

      <Modal
        title={`预约 - ${bookingModal?.name}`}
        open={!!bookingModal}
        onCancel={() => { setBookingModal(null); setError(''); setBookingTime(null); }}
        onOk={bookResource}
        confirmLoading={submitting}
        okText="确认预约"
      >
        {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 12 }} />}
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>
            <Text>预约时间段：</Text>
            <RangePicker
              showTime={{ format: 'HH:mm' }}
              format="YYYY-MM-DD HH:mm"
              style={{ width: '100%', marginTop: 8 }}
              onChange={setBookingTime}
              disabledDate={d => d && d < dayjs().startOf('day')}
            />
          </div>
          <div>
            <Text>备注（可选）：</Text>
            <Input.TextArea
              rows={2}
              value={bookingRemark}
              onChange={e => setBookingRemark(e.target.value)}
              placeholder="会议用途、联系方式等"
              style={{ marginTop: 8 }}
            />
          </div>
        </Space>
      </Modal>
    </PortalLayout>
  );
}
