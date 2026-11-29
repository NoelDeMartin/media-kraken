import Model from './FollowAction.schema';

export default class FollowAction extends Model {
    public static cloud = { path: '/following/' };
}
